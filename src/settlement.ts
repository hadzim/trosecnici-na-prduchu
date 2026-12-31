import { ammunition, quiverSpace, stowArrows } from './equipment';
import { animalTraits, enchanted, iceGuard } from './animal-rules';
import { createArrival } from './arrivals';
import { CorralSimulation } from './corral-simulation';
import type { Campaign } from './campaign';
import {
  compareDemand,
  compareEconomicDemand,
  MAX_RESERVE_TARGET,
  RESERVE_TARGETS,
  TRADE_RATE,
} from './economy';
import { EquipmentSystem, type EquipmentSystemHost } from './equipment-system';
import { days, HOUSE_RECOVERY_SECONDS } from './game-time';
import { facesOpenSea, harborAccess, harborShore, VOYAGE_SUPPLIES } from './harbor';
import { storageStock } from './inventory';
import { isResource } from './item-types';
import { LogisticsSystem, type LogisticsSystemHost } from './logistics-system';
import { isMissionBuilding, mineProducts } from './missions';
import { extractMineral, MINERAL_MINING_SECONDS } from './minerals';
import { factoryEntrance, factoryInputs, isFactory, RECIPES } from './production';
import { ProductionSystem } from './production-system';
import {
  dist,
  isHuntTarget,
  isTool,
  matches,
  resourceProduct,
  storageRoom,
  toolFor,
  toolName,
} from './settlement-helpers';
import {
  actorMaxHealth,
  buildable,
  findPathToAny,
  isCarrier,
  key,
  type Cell,
  type DeathSite,
  type InventoryItem,
  type Settler,
  type WorkAction,
  walkable,
} from './settlers';
import { StableSystem, type StableSystemHost } from './stable-system';
import {
  canStudySkill,
  isSkill,
  practiceSkill,
  SKILL_NAMES,
  studySpeed,
  workProgress,
  workTime,
} from './skills';
import { hasBow, leaveTower, TOWER_CAPACITY } from './tower-defense';
import { WorkerSystem, type WorkerSystemHost } from './worker-system';
import { objectName, type World, type WorldObject } from './world';
import type { WildlifeSnapshot } from './wildlife';
export { corralCapacity, corralCell } from './corral-layout';
export {
  ACTIONS,
  BUILDING_NAMES,
  CORRAL_COST,
  COSTS,
  demolitionRefund,
  DONKEY_TRAINING_TIME,
  footprint,
  FOOTPRINTS,
  initialCorral,
  ITEMS,
  stableBase,
  targetSize,
} from './definitions';
export type { Building, BuildingKind, Job, Livestock, Storage } from './definitions';

import {
  ACTIONS,
  Building,
  buildingCapacity,
  constructionCost,
  constructionWork,
  deliveryCost,
  deliveryMaterials,
  CORRAL_COST,
  demolitionRefund,
  footprint,
  FOOTPRINTS,
  initialCorral,
  isUpgradeable,
  Job,
  Storage,
  targetSize,
} from './definitions';

const BOW_RANGE = 5;
const BOW_DAMAGE = 30;
const BOW_SHOT_SECONDS = 1;
export type BowShot = (person: Settler, animal: WorldObject, poisoned: boolean) => void;
export interface TerrainChange extends Cell {
  terrain: 'grass' | 'shallows';
}

export class Settlement {
  private systemContext = this.createSystemContext();
  private createSystemContext() {
    const owner = this;
    return {
      get buildings() {
        return owner.buildings;
      },
      get storages() {
        return owner.storages;
      },
      get demand() {
        return owner.demand;
      },
      allowsItem: (item: string) => owner.allowsItem(item),
      produced: (item: string) => {
        const campaign = owner.campaign;
        if (
          campaign &&
          ((campaign.mission === 3 && item === 'crossbow') ||
            (campaign.mission === 5 && item === 'poisonArrow') ||
            (campaign.mission === 6 && item === 'quiver'))
        )
          campaign.complete = true;
      },
      dropItems: (...args: Parameters<StableSystemHost['dropItems']>) => owner.dropItems(...args),
      clean: (...args: Parameters<EquipmentSystemHost['clean']>) => owner.clean(...args),
      has: (...args: Parameters<WorkerSystemHost['has']>) => owner.has(...args),
      get drops() {
        return owner.drops;
      },
      stores: (...args: Parameters<WorkerSystemHost['stores']>) => owner.stores(...args),
      setAction: (...args: Parameters<EquipmentSystemHost['setAction']>) =>
        owner.setAction(...args),
      assign: (...args: Parameters<WorkerSystemHost['assign']>) => owner.assign(...args),
      canApproach: (person: Settler, target: Cell) => owner.pathToTarget(person, target) !== null,
      assignTerrain: (person: Settler) => owner.assignTerrain(person),
      get jobs() {
        return owner.jobs;
      },
      add: (...args: Parameters<EquipmentSystemHost['add']>) => owner.add(...args),
      free: (...args: Parameters<WorkerSystemHost['free']>) => owner.free(...args),
      cellFree: (...args: Parameters<StableSystemHost['cellFree']>) => owner.cellFree(...args),
      spendWarehouseStock: (cost: Record<string, number>) => owner.spendWarehouseStock(cost),
      get blocked() {
        return owner.blocked;
      },
      get world() {
        return owner.world;
      },
      get corrals() {
        return owner.corrals;
      },
      get people() {
        return owner.people;
      },
      get released() {
        return owner.released;
      },
      get carrierSerial() {
        return owner.carrierSerial;
      },
      set carrierSerial(value) {
        owner.carrierSerial = value;
      },
      get nextScan() {
        return owner.nextScan;
      },
      get resourceTargets() {
        return owner.resourceTargets;
      },
      get harvestPiles() {
        return owner.harvestPiles;
      },
      get groundTargets() {
        return owner.groundTargets;
      },
      get buildingTargets() {
        return owner.buildingTargets;
      },
      sortedRequests: (...args: Parameters<LogisticsSystemHost['sortedRequests']>) =>
        owner.sortedRequests(...args),
      get corralWoodDemand() {
        return owner.corralWoodDemand;
      },
      get corralWood() {
        return owner.corralWood;
      },
      get reserveDemand() {
        return owner.reserveDemand;
      },
      corralWoodRequired: (...args: Parameters<LogisticsSystemHost['corralWoodRequired']>) =>
        owner.corralWoodRequired(...args),
      get constructionDemand() {
        return owner.constructionDemand;
      },
      get factoryDemand() {
        return owner.factoryDemand;
      },
      deliverDemandCargo: (...args: Parameters<WorkerSystemHost['deliverDemandCargo']>) =>
        owner.deliverDemandCargo(...args),
      returnTools: (...args: Parameters<WorkerSystemHost['returnTools']>) =>
        owner.returnTools(...args),
      fetchDemand: (...args: Parameters<WorkerSystemHost['fetchDemand']>) =>
        owner.fetchDemand(...args),
      canDeliver: (...args: Parameters<WorkerSystemHost['canDeliver']>) =>
        owner.canDeliver(...args),
      canStoreReserve: (kind: string, person?: Settler) =>
        owner.logisticsSystem.canStoreReserve(kind, person),
      canSupplyDemand: (person: Settler, kind: string, construction: boolean) =>
        owner.logisticsSystem.canSupplyDemand(person, kind, construction),
      canGetTool: (person: Settler, kind: string) => owner.logisticsSystem.canGetTool(person, kind),
      fetchTool: (person: Settler, kind: string) => owner.logisticsSystem.fetchTool(person, kind),
      availableSupply: (...args: Parameters<WorkerSystemHost['availableSupply']>) =>
        owner.availableSupply(...args),
      incomingReserveSupply: (kind: string) => owner.logisticsSystem.incomingReserveSupply(kind),
      sites: (...args: Parameters<WorkerSystemHost['sites']>) => owner.sites(...args),
      missing: (...args: Parameters<WorkerSystemHost['missing']>) => owner.missing(...args),
      fetchReserve: (...args: Parameters<WorkerSystemHost['fetchReserve']>) =>
        owner.fetchReserve(...args),
      needsCargo: (...args: Parameters<WorkerSystemHost['needsCargo']>) =>
        owner.needsCargo(...args),
      putDown: (...args: Parameters<WorkerSystemHost['putDown']>) => owner.putDown(...args),
      captureStable: (...args: Parameters<WorkerSystemHost['captureStable']>) =>
        owner.captureStable(...args),
      fetchGround: (...args: Parameters<WorkerSystemHost['fetchGround']>) =>
        owner.fetchGround(...args),
      fetchProductionOutput: (person: Settler) =>
        owner.logisticsSystem.fetchProductionOutput(person),
      fetchFood: (person: Settler) => owner.logisticsSystem.fetchFood(person),
      fetchForSite: (...args: Parameters<WorkerSystemHost['fetchForSite']>) =>
        owner.fetchForSite(...args),
    };
  }

  private productionSystem = new ProductionSystem(this.systemContext);
  private equipmentSystem = new EquipmentSystem(this.systemContext);
  private stableSystem = new StableSystem(this.systemContext);
  private logisticsSystem = new LogisticsSystem(this.systemContext);
  private workerSystem = new WorkerSystem(this.systemContext);
  buildings: Building[] = [];
  storages: Storage[] = [];
  get stock() {
    return storageStock(this.storages);
  }
  get warehouseStock() {
    return storageStock(this.storages.filter((s) => !s.factory));
  }
  get demand() {
    const result = this.constructionDemand;
    for (const [kind, quantity] of Object.entries(this.factoryDemand))
      result[kind] = (result[kind] ?? 0) + quantity;
    return result;
  }
  private demandFor(construction: boolean) {
    const result: Record<string, number> = {};
    for (const request of this.demandRequests())
      if (request.construction === construction)
        result[request.kind] = (result[request.kind] ?? 0) + request.quantity;
    return result;
  }
  get constructionDemand() {
    const result = this.demandFor(true);
    const expansion = this.corralWoodDemand;
    if (expansion) result.wood = (result.wood ?? 0) + expansion;
    return result;
  }
  get factoryDemand() {
    return this.demandFor(false);
  }
  get corralWood() {
    return this.storages.filter((s) => !s.factory).reduce((n, s) => n + (s.items.wood ?? 0), 0);
  }
  private corralWoodRequired() {
    return this.buildings.filter((b) => this.canExpandCorral(b)).length * CORRAL_COST;
  }
  get corralWoodDemand() {
    return Math.max(0, this.corralWoodRequired() - this.corralWood);
  }
  reserveTargets: Record<string, number> = { ...RESERVE_TARGETS };
  private departure?: string;
  get voyageComplete() {
    return this.departure !== undefined;
  }
  get departureHarbor() {
    return this.departure;
  }
  setReserveTarget(kind: string, quantity: number) {
    if (
      !isResource(kind) ||
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > MAX_RESERVE_TARGET
    )
      return false;
    this.reserveTargets[kind] = quantity;
    return true;
  }
  get reserveDemand() {
    const result: Record<string, number> = {};
    const stock = this.warehouseStock;
    for (const [kind, target] of Object.entries(this.reserveTargets)) {
      const stored = stock[kind] ?? 0;
      if (stored < target) result[kind] = target - stored;
    }
    return result;
  }
  jobs = new Map<string, Job>();
  autoHunt = false;
  released: WorldObject[] = [];
  private clock = 0;
  private nextScan = new Map<string, number>();
  private resourceTargets = new Map<string, string>();
  private harvestPiles = new Map<string, number>();
  private groundTargets = new Map<string, number>();
  private buildingTargets = new Map<string, string>();
  private terrainTargets = new Map<string, TerrainChange>();
  private terrainEdits = new Map<string, TerrainChange>();
  terrainRevision = 0;
  private buildingSerial = 0;
  private carrierSerial = 0;
  private corrals = new Map<string, CorralSimulation>();
  constructor(
    private world: World,
    private people: Settler[],
    private blocked: Set<string>,
    private drops: DeathSite[],
    readonly campaign?: Campaign,
  ) {
    const wreck = world.objects.find((o) => o.kind === 'wreck') ?? people[0].spawn;
    this.storages.push({
      id: 'wreck-store',
      x: wreck.x,
      y: wreck.y,
      capacity: 10,
      items: { axe: 2, pickaxe: 2, hammer: 2, rope: 2, bow: 1 },
    });
    if (campaign?.mission) {
      const wreckStore = this.storages[0];
      wreckStore.capacity = 30;
      wreckStore.items.arrow = 6;
      wreckStore.items.sword = 1;
      if (campaign.mission === 4) {
        wreckStore.items.crossbow = 3;
        wreckStore.items.arrow = 10;
      } else if (campaign.mission === 6) wreckStore.items.crossbow = 2;
      else if (campaign.mission === 7) {
        Object.assign(wreckStore.items, { crossbow: 5, quiver: 5, poisonArrow: 25, arrow: 2 });
      }
    }
  }

  private updateProduction(dt: number): void {
    return this.productionSystem.updateProduction(dt);
  }
  receiveArrival(year: number, lives?: number) {
    const person = createArrival(this.world, this.blocked, this.people, year, lives);
    if (person) this.people.push(person);
    return person;
  }

  snapshot() {
    return {
      buildings: this.buildings,
      storages: this.storages,
      reserveTargets: this.reserveTargets,
      departure: this.departure,
      jobs: [...this.jobs],
      released: this.released,
      clock: this.clock,
      buildingSerial: this.buildingSerial,
      carrierSerial: this.carrierSerial,
      nextScan: [...this.nextScan],
      resourceTargets: [...this.resourceTargets],
      harvestPiles: [...this.harvestPiles],
      groundTargets: [...this.groundTargets],
      buildingTargets: [...this.buildingTargets],
      terrainTargets: [...this.terrainTargets],
      terrainEdits: [...this.terrainEdits.values()],
      escorts: this.stableSystem.snapshotEscorts(),
      corrals: this.buildings
        .filter((b) => b.kind === 'stable' && b.progress >= 1)
        .map((b) => {
          const corral = this.corralSimulation(b);
          corral.sync();
          return [b.id, corral.simulation.snapshot()] as [string, WildlifeSnapshot];
        }),
    };
  }

  restore(saved: ReturnType<Settlement['snapshot']>) {
    this.buildings = saved.buildings;
    this.storages = saved.storages;
    this.reserveTargets = { ...RESERVE_TARGETS, ...saved.reserveTargets };
    this.departure = saved.departure;
    this.jobs = new Map(saved.jobs);
    this.released = saved.released;
    this.clock = saved.clock;
    this.buildingSerial = saved.buildingSerial;
    this.carrierSerial = saved.carrierSerial;
    this.nextScan = new Map(saved.nextScan);
    this.resourceTargets = new Map(saved.resourceTargets);
    this.harvestPiles = new Map(saved.harvestPiles);
    this.groundTargets = new Map(saved.groundTargets);
    this.buildingTargets = new Map(saved.buildingTargets);
    this.terrainTargets = new Map(saved.terrainTargets ?? []);
    for (const edit of saved.terrainEdits ?? []) this.applyTerrainChange(edit);
    this.stableSystem.restoreEscorts(saved.escorts);
    for (const [id, state] of saved.corrals) {
      const building = this.buildings.find((b) => b.id === id);
      if (!building) continue;
      const corral = this.corralSimulation(building);
      corral.sync();
      corral.simulation.restore(state);
    }
  }
  canProduce(id: string, item: string, quantity = 1): boolean {
    return (
      this.canQueueProduction(id, item) && this.productionSystem.canProduce(id, item, quantity)
    );
  }
  allowsItem(item: string): boolean {
    const id = this.campaign?.mission;
    if (item === 'poison' || item === 'poisonArrow') return id === 5 || id === 7;
    if (item === 'snakeSkin') return id === 6;
    if (item === 'quiver') return id === 6 || id === 7;
    return !!id || (item !== 'arrow' && item !== 'crossbow');
  }
  canQueueProduction(id: string, item: string): boolean {
    return this.allowsItem(item) && this.productionSystem.canQueueProduction(id, item);
  }
  queueProduction(id: string, item: string, quantity = 1): boolean {
    return (
      this.canQueueProduction(id, item) && this.productionSystem.queueProduction(id, item, quantity)
    );
  }
  cancelProduction(id: string, item: string): boolean {
    return this.productionSystem.cancelProduction(id, item);
  }
  private demandRequests() {
    return this.buildings.flatMap((building) => {
      const costs = deliveryCost(building);
      const construction = !!costs;
      const kinds = costs
        ? Object.keys(costs)
        : isFactory(building.kind)
          ? factoryInputs(building.kind)
          : [];
      return kinds
        .map((kind) => ({ building, kind, construction, quantity: this.missing(building, kind) }))
        .filter((r) => r.quantity > 0);
    });
  }
  private sortedRequests(person: Settler, kind?: string, construction?: boolean) {
    const buildingDemand = this.constructionDemand,
      factoryDemand = this.factoryDemand;
    return this.demandRequests()
      .filter(
        (r) =>
          (!kind || r.kind === kind) &&
          (construction === undefined || r.construction === construction),
      )
      .sort(
        (a, b) =>
          Number(b.construction) - Number(a.construction) ||
          compareDemand(a.kind, b.kind, a.construction ? buildingDemand : factoryDemand) ||
          b.quantity - a.quantity ||
          dist(person, a.building) - dist(person, b.building),
      );
  }
  private deliverDemandCargo(person: Settler): boolean {
    return this.logisticsSystem.deliverDemandCargo(person);
  }

  private fetchDemand(
    person: Settler,
    kind?: string | undefined,
    tier?: boolean | undefined,
  ): boolean {
    return this.logisticsSystem.fetchDemand(person, kind, tier);
  }
  private fetchReserve(person: Settler, kind: string): boolean {
    return this.logisticsSystem.fetchReserve(person, kind);
  }
  private availableSupply(kind: string): number {
    return this.logisticsSystem.availableSupply(kind);
  }
  equip(person: Settler, kind: string): boolean {
    return this.equipmentSystem.equip(person, kind);
  }
  private putOnArmor(person: Settler): void {
    return this.equipmentSystem.putOnArmor(person);
  }
  canWearArmor(person: Settler): boolean {
    return this.equipmentSystem.canWearArmor(person);
  }
  requestArmor(person: Settler): boolean {
    return this.equipmentSystem.requestArmor(person);
  }
  unequip(person: Settler, kind: string): boolean {
    return this.equipmentSystem.unequip(person, kind);
  }
  hasEquipmentSource(kind: string): boolean {
    return this.equipmentSystem.hasSource(kind);
  }
  takeEquipment(person: Settler, kind: string, dropIndex?: number): boolean {
    return this.equipmentSystem.takeEquipment(person, kind, dropIndex);
  }
  dropHeld(person: Settler, kind: string): void {
    return this.equipmentSystem.dropHeld(person, kind);
  }
  setAction(person: Settler, action: WorkAction) {
    if (isCarrier(person)) action = 'carry';
    if (action === 'hunt') action = 'move';
    if (action !== person.action && !this.allowsAction(action)) return;
    this.stableSystem.cancelEscort(person);
    leaveTower(person);
    this.groundTargets.delete(person.id);
    this.resourceTargets.delete(person.id);
    this.buildingTargets.delete(person.id);
    this.terrainTargets.delete(person.id);
    this.jobs.delete(person.id);
    person.action = action;
    person.sheltered = undefined;
    person.study = undefined;
    person.workStatus = undefined;
    // Finish the current edge when changing jobs.
    person.path =
      Number.isInteger(person.x) && Number.isInteger(person.y) ? [] : person.path.slice(0, 1);
    this.nextScan.set(person.id, 0);
  }
  place(kind: Building['kind'], x: number, y: number): Building | null {
    if (!this.canPlace(x, y, kind)) return null;
    const building: Building = {
      id: `building-${this.buildingSerial++}`,
      kind,
      x,
      y,
      progress: 0,
      materials: {},
    };
    if (kind === 'stable') {
      building.corral = initialCorral(x, y);
      building.animals = [];
    }
    this.buildings.push(building);
    const cells = new Set(footprint(kind, x, y).map(key));
    const objects = this.world.objects.filter(
      (object) =>
        object.category !== 'berries' ||
        !cells.has(key({ x: Math.round(object.x), y: Math.round(object.y) })),
    );
    if (objects.length !== this.world.objects.length) this.world.objects = objects;
    for (const cell of cells) this.blocked.add(cell);
    return building;
  }
  placementCells(kind: Building['kind'], x: number, y: number) {
    const cells = footprint(kind, x, y);
    if (kind !== 'harbor')
      return cells.map((cell) => ({
        ...cell,
        valid: this.cellFree(cell.x, cell.y, { clearBushes: true }),
      }));
    const harbor = { x, y };
    const accessible =
      harborAccess(this.world, this.blocked, harbor).length > 0 &&
      facesOpenSea(this.world, harbor, cells);
    return cells.map((cell) => {
      const terrain = this.world.tileAt(cell.x, cell.y)?.terrain;
      return {
        ...cell,
        valid:
          accessible &&
          (terrain === 'sea' || terrain === 'shallows') &&
          this.cellFree(cell.x, cell.y, { harbor: true, clearBushes: true }),
      };
    });
  }
  canPlace(x: number, y: number, kind: Building['kind'] = 'tower') {
    return this.allowsBuilding(kind) && this.placementCells(kind, x, y).every((cell) => cell.valid);
  }
  allowsAction(action: WorkAction) {
    return this.campaign?.allowsAction(action) ?? true;
  }
  allowsBuilding(kind: Building['kind']) {
    return this.campaign?.allowsBuilding(kind) ?? !isMissionBuilding(kind);
  }
  private spendWarehouseStock(cost: Record<string, number>) {
    const storages = this.storages.filter((s) => !s.factory);
    const stock = storageStock(storages);
    if (!Object.entries(cost).every(([kind, quantity]) => (stock[kind] ?? 0) >= quantity))
      return false;
    for (const [kind, quantity] of Object.entries(cost)) {
      let remaining = quantity;
      for (const storage of storages) {
        const taken = Math.min(storage.items[kind] ?? 0, remaining);
        if (taken > 0) storage.items[kind] -= taken;
        remaining -= taken;
        if (!remaining) break;
      }
    }
    return true;
  }
  tradeExit(building: Building) {
    const door = factoryEntrance(building);
    const exits = [
      door,
      ...footprint('market', building.x, building.y).flatMap(({ x, y }) => [
        { x: x + 1, y },
        { x: x - 1, y },
        { x, y: y + 1 },
        { x, y: y - 1 },
      ]),
    ];
    return exits.find(
      (tile) => !this.blocked.has(key(tile)) && walkable(this.world, this.blocked, tile),
    );
  }
  trade(id: string, offer: string, receive: string) {
    const building = this.buildings.find(
      (b) => b.id === id && b.kind === 'market' && b.progress >= 1,
    );
    if (!building || !isResource(offer) || !isResource(receive) || offer === receive) return false;
    const exit = this.tradeExit(building);
    if (!exit || !this.spendWarehouseStock({ [offer]: TRADE_RATE })) return false;
    this.dropItems(exit, [{ kind: receive, quantity: 1 }], building.id);
    return true;
  }
  startShip(id: string) {
    if (this.campaign?.mission) return false;
    const harbor = this.buildings.find(
      (b) => b.id === id && b.kind === 'harbor' && b.progress >= 1,
    );
    if (!harbor || harbor.ship || this.voyageComplete) return false;
    harbor.ship = { progress: 0, materials: {} };
    return true;
  }
  canDepart(harbor: Building) {
    return (
      !this.voyageComplete &&
      harbor.kind === 'harbor' &&
      harbor.ship?.progress === 1 &&
      this.people.some((p) => p.health > 0 && !isCarrier(p)) &&
      Object.entries(VOYAGE_SUPPLIES).every(
        ([kind, needed]) => (harbor.shipCargo?.[kind] ?? 0) >= needed,
      )
    );
  }
  canLoadShip(person: Settler, harbor: Building) {
    return !!harbor.shipCargo && this.needsCargo(harbor, person);
  }
  loadShip(person: Settler, harbor: Building) {
    if (!this.canLoadShip(person, harbor) || !this.allowsAction('carry')) return false;
    this.setAction(person, 'carry');
    return this.assign(person, 'supply', harbor.id, harbor);
  }
  depart(id: string) {
    const harbor = this.buildings.find((b) => b.id === id);
    if (!harbor || !this.canDepart(harbor)) return false;
    this.departure = id;
    return true;
  }
  upgradeBuilding(id: string) {
    const building = this.buildings.find((b) => b.id === id);
    if (
      !building ||
      constructionWork(building) ||
      building.upgraded ||
      !isUpgradeable(building.kind)
    )
      return false;
    building.upgrade = { progress: 0, materials: {} };
    return true;
  }
  demolish(id: string, salvage = true) {
    const building = this.buildings.find((b) => b.id === id);
    if (!building) return false;
    if (salvage) {
      const refundPoint =
        building.kind === 'harbor'
          ? (harborAccess(this.world, this.blocked, building)[0] ??
            harborShore(this.world, building)[0] ??
            building)
          : building;
      this.dropItems(refundPoint, demolitionRefund(building), building.id);
      if (building.shipCargo)
        this.dropItems(
          refundPoint,
          Object.entries(building.shipCargo).map(([kind, quantity]) => ({ kind, quantity })),
          `${id}-cargo`,
        );
      for (const job of building.production ?? [])
        if (!job.waiting)
          this.dropItems(
            building,
            Object.entries(RECIPES[job.item].inputs).map(([kind, quantity]) => ({
              kind,
              quantity,
            })),
            building.id,
          );
      const storage = this.storages.find((s) => s.id === id);
      if (storage) {
        this.dropItems(
          building,
          Object.entries(storage.items).map(([kind, quantity]) => ({ kind, quantity })),
          `${id}-storage`,
        );
        storage.items = {};
      }
    }
    for (const [index, animal] of (building.animals ?? []).entries()) {
      const cell =
        animal.x !== undefined && animal.y !== undefined
          ? { x: animal.x, y: animal.y }
          : (building.corral?.[index] ?? { x: building.x, y: building.y });
      this.released.push({
        ...animal,
        id: animal.id,
        kind: animal.kind,
        category: 'animals',
        x: cell.x,
        y: cell.y,
        variant: animal.variant ?? 0,
        sex: animal.sex,
        age: animal.age,
        health: animal.health,
      });
    }
    this.corrals.delete(id);
    this.buildings = this.buildings.filter((b) => b.id !== id);
    this.storages = this.storages.filter((s) => s.id !== id);
    const cells = new Map<string, Cell>(
      [...footprint(building.kind, building.x, building.y), ...(building.corral ?? [])].map(
        (cell) => [`${cell.x},${cell.y}`, cell],
      ),
    );
    for (const cell of cells.values()) this.blocked.delete(`${cell.x},${cell.y}`);
    for (const person of this.people) {
      if (person.tower === id) this.setAction(person, 'move');
      const job = this.jobs.get(person.id),
        sheltered = person.sheltered === id,
        preferred = this.buildingTargets.get(person.id) === id;
      if (sheltered) {
        person.sheltered = undefined;
        person.study = undefined;
      }
      if (preferred) this.buildingTargets.delete(person.id);
      if (sheltered || preferred || job?.target === id || job?.goal === id) {
        this.cancelJob(person);
        person.workStatus = undefined;
      }
    }
    return true;
  }
  abduct(person: Settler) {
    const index = this.people.indexOf(person);
    if (index < 0 || isCarrier(person) || person.health <= 0) return false;
    this.setAction(person, 'move');
    this.dropItems(person, [...person.inventory, ...(person.equipment ?? [])], person.id);
    this.nextScan.delete(person.id);
    this.harvestPiles.delete(person.id);
    this.people.splice(index, 1);
    return true;
  }
  private cellFree(x: number, y: number, { harbor = false, clearBushes = false } = {}) {
    if (this.people.some((p) => p.towerExit?.x === x && p.towerExit?.y === y)) return false;
    const cell = { x, y };
    const onCell = (object: Cell) => Math.round(object.x) === x && Math.round(object.y) === y;
    const clearBush =
      clearBushes &&
      this.world.objects.some((object) => object.category === 'berries' && onCell(object)) &&
      !this.buildings.some(
        (building) =>
          footprint(building.kind, building.x, building.y).some(onCell) ||
          building.corral?.some(onCell),
      );
    if (
      harbor
        ? !clearBush && this.blocked.has(key(cell))
        : !buildable(this.world, this.blocked, cell, clearBush)
    )
      return false;
    return (
      !this.drops.some(
        (d) =>
          d.items.some((i) => i.quantity > 0) && Math.round(d.x) === x && Math.round(d.y) === y,
      ) &&
      !this.world.objects.some((o) => onCell(o) && !(clearBush && o.category === 'berries')) &&
      !this.people.some(
        (p) =>
          (Math.round(p.x) === x && Math.round(p.y) === y) ||
          p.path.some((c) => c.x === x && c.y === y),
      )
    );
  }
  corralNextCell(building: Building): Cell | null {
    return this.stableSystem.corralNextCell(building);
  }

  canExpandCorral(building: Building): boolean {
    return this.stableSystem.canExpandCorral(building);
  }
  expandCorral(id: string): boolean {
    return this.stableSystem.expandCorral(id);
  }
  private captureStable(person: Settler): Building {
    return this.stableSystem.captureStable(person);
  }
  private capture(person: Settler, object: WorldObject): boolean {
    return this.stableSystem.capture(person, object);
  }
  corralSimulation(building: Building): CorralSimulation {
    return this.stableSystem.corralSimulation(building);
  }
  releaseAnimal(id: string, animalId: string): boolean {
    return this.stableSystem.releaseAnimal(id, animalId);
  }
  private updateLivestock(dt: number): void {
    return this.stableSystem.updateLivestock(dt);
  }

  canTrainDonkey(id: string): boolean {
    return this.stableSystem.canTrainDonkey(id);
  }
  trainDonkey(id: string): boolean {
    return this.stableSystem.trainDonkey(id);
  }
  private updateDonkeyTraining(dt: number): void {
    return this.stableSystem.updateDonkeyTraining(dt);
  }
  removeCarrier(id: string): boolean {
    return this.stableSystem.removeCarrier(id);
  }
  private pathToTarget(person: Settler, target: Cell, adjacentOnly = false): Cell[] | null {
    const moving = !Number.isInteger(person.x) || !Number.isInteger(person.y);
    const start =
      person.path[0] && moving
        ? person.path[0]
        : { x: Math.round(person.x), y: Math.round(person.y) };
    if (!Number.isInteger(start.x) || !Number.isInteger(start.y)) return null;
    if ('kind' in target && target.kind === 'harbor') {
      const path = findPathToAny(
        this.world,
        this.blocked,
        start,
        harborAccess(this.world, this.blocked, target),
        person.size ?? 1.5,
      );
      return path && (moving ? [start, ...path] : path);
    }
    const entrances: Cell[] = [];
    const size = targetSize(target);
    for (let dx = -1; dx <= size; dx++)
      for (let dy = -1; dy <= size; dy++) {
        if (adjacentOnly && dx === 0 && dy === 0) continue;
        if (dx >= 0 && dx < size && dy >= 0 && dy < size && size > 1) continue;
        const cell = { x: Math.round(target.x) + dx, y: Math.round(target.y) + dy };
        if (dist(cell, target) > 1.15) continue;
        entrances.push(cell);
      }
    const path = findPathToAny(this.world, this.blocked, start, entrances, person.size ?? 1.5);
    return path && (moving ? [start, ...path] : path);
  }
  private approach(person: Settler, target: Cell, adjacentOnly = false) {
    const path = this.pathToTarget(person, target, adjacentOnly);
    if (!path) return false;
    person.path = path;
    return true;
  }
  assign(person: Settler, kind: Job['kind'], target: string, position: Cell) {
    if (isCarrier(person) && !['loot', 'withdraw', 'supply', 'deposit'].includes(kind))
      return false;
    if (kind === 'build' && !person.inventory.some((i) => i.kind === 'hammer' && i.quantity > 0))
      return false;
    if (person.health <= 0 || !this.approach(person, position, kind === 'terrain')) return false;
    person.sheltered = undefined;
    person.study = undefined;
    this.jobs.set(person.id, { kind, target, progress: 0 });
    return true;
  }
  enter(person: Settler, building: Building) {
    if (this.entryBlockReason(person, building)) return false;
    this.setAction(person, 'move');
    return this.assign(person, 'shelter', building.id, building);
  }
  missionWork(person: Settler, building: Building, product?: string) {
    if (
      !this.campaign?.mission ||
      !this.buildings.includes(building) ||
      building.progress < 1 ||
      isCarrier(person) ||
      person.health <= 0
    )
      return false;
    if (building.kind === 'herbalist') return this.enter(person, building);
    if (building.kind === 'mine') {
      if (!product || !mineProducts(building).includes(product)) return false;
    } else if (building.kind === 'armory') {
      const swords = this.storages.find((s) => s.id === building.id)?.items.sword ?? 0;
      const training = [...this.jobs.values()].filter(
        (j) => j.kind === 'train' && j.target === building.id,
      ).length;
      if (person.warrior || swords <= training) return false;
    } else return false;
    this.setAction(person, 'move');
    if (!this.assign(person, building.kind === 'mine' ? 'extract' : 'train', building.id, building))
      return false;
    this.jobs.get(person.id)!.item = product;
    return true;
  }
  schoolStudents(building: Building) {
    return this.people.filter((person) => {
      const job = this.jobs.get(person.id);
      return (
        person.health > 0 &&
        !!person.study &&
        (person.sheltered === building.id ||
          (job?.kind === 'shelter' && job.target === building.id))
      );
    });
  }
  sendToSchool(person: Settler, building: Building, skill: string) {
    if (
      building.kind !== 'school' ||
      building.progress < 1 ||
      !this.buildings.includes(building) ||
      isCarrier(person) ||
      person.health <= 0 ||
      person.study ||
      person.tower ||
      !isSkill(skill) ||
      !canStudySkill(person, skill) ||
      this.schoolStudents(building).length >= buildingCapacity('school', building.upgraded) ||
      !this.approach(person, building)
    )
      return false;
    const path = person.path;
    this.setAction(person, 'move');
    person.path = path;
    person.study = skill;
    person.workStatus = 'Jde studovat';
    this.jobs.set(person.id, { kind: 'shelter', target: building.id, progress: 0 });
    return true;
  }
  entryBlockReason(person: Settler, building: Building): string | null {
    if (isCarrier(person)) return 'Oslík nosič nemůže vstoupit do budovy.';
    if (person.tower === building.id) return 'Postava už tuto věž obsazuje.';
    if (person.health <= 0) return 'Postava se právě vrací k lodi.';
    if (building.progress < 1) return 'Budova ještě není dokončená.';
    if (building.kind !== 'house' && building.kind !== 'herbalist' && building.kind !== 'tower')
      return 'Do této budovy nelze vstoupit.';
    if (building.kind === 'tower' && !hasBow(person))
      return 'Pro obsazení věže musí mít postava luk v ruce.';
    const occupied = this.people.filter(
      (p) =>
        p.sheltered === building.id ||
        p.tower === building.id ||
        (this.jobs.get(p.id)?.kind === 'shelter' && this.jobs.get(p.id)?.target === building.id),
    ).length;
    if (
      occupied >=
      (building.kind === 'tower' ? TOWER_CAPACITY : buildingCapacity('house', building.upgraded))
    )
      return building.kind === 'tower'
        ? 'Věž je obsazená. Pojme jednoho lučištníka.'
        : building.kind === 'house'
          ? 'Dům je plný.'
          : 'Bylinkářství je plné.';
    return null;
  }
  get iceEnemies() {
    return this.world.objects.filter((o) => iceGuard(o.kind) && !o.tamedBy);
  }
  get cobraCount() {
    return this.world.objects.filter((o) => o.kind === 'cobra' && (o.health ?? 1) > 0).length;
  }
  target(person: Settler, object: WorldObject) {
    if (isCarrier(person)) return false;
    if (object.kind === 'queen' && (this.campaign?.mission !== 4 || this.cobraCount > 0))
      return false;
    const action = person.action ?? 'move';
    if (!this.allowsAction(action) || !matches(action, object)) return false;
    this.setAction(person, action);
    this.resourceTargets.set(person.id, object.id);
    this.choose(person);
    return true;
  }
  hunt(person: Settler, animal: WorldObject) {
    if (
      isCarrier(person) ||
      person.health <= 0 ||
      !hasBow(person) ||
      (this.campaign?.mission && !ammunition(person, enchanted(animal.kind))) ||
      !this.allowsAction('hunt') ||
      !isHuntTarget(animal) ||
      !this.world.objects.includes(animal)
    )
      return false;
    this.setAction(person, 'move');
    this.startHunt(person, animal);
    return true;
  }
  private startHunt(person: Settler, animal: WorldObject) {
    this.jobs.set(person.id, { kind: 'hunt', target: animal.id, progress: BOW_SHOT_SECONDS });
    person.workStatus = `Loví · ${objectName(animal)}`;
  }
  setAutoHunt(active: boolean) {
    this.autoHunt = active;
    for (const person of this.people) {
      if (isCarrier(person) || person.health <= 0) continue;
      if (active || this.jobs.get(person.id)?.kind === 'hunt') {
        this.setAction(person, person.action ?? 'move');
      } else if (person.workStatus === 'Rozhlíží se po kořisti') {
        person.workStatus = undefined;
      }
    }
  }
  private *livestockTargets() {
    for (const building of this.buildings)
      for (const animal of building.animals ?? [])
        if (animal.x !== undefined && animal.y !== undefined)
          yield { building, animal: animal as WorldObject };
  }
  huntPrey(id: string) {
    return (
      this.world.objects.find((object) => object.id === id) ??
      (this.autoHunt
        ? [...this.livestockTargets()].find(({ animal }) => animal.id === id)?.animal
        : undefined)
    );
  }
  private chooseAutoHunt(person: Settler) {
    this.nextScan.set(person.id, this.clock + 1);
    const claimed = new Set(
      [...this.jobs.values()].filter((job) => job.kind === 'hunt').map((job) => job.target),
    );
    const targets = [
      ...this.world.objects.filter(isHuntTarget),
      ...[...this.livestockTargets()].map(({ animal }) => animal).filter(isHuntTarget),
    ].sort(
      (a, b) =>
        Number(claimed.has(a.id)) - Number(claimed.has(b.id)) || dist(person, a) - dist(person, b),
    );
    for (const target of targets) {
      if (enchanted(target.kind) && !ammunition(person, true)) continue;
      if (dist(person, target) > BOW_RANGE) {
        const path = this.huntPath(person, target);
        if (!path) continue;
        person.path = path;
      }
      this.startHunt(person, target);
      return;
    }
    person.workStatus = 'Rozhlíží se po kořisti';
  }
  private huntPath(person: Settler, animal: WorldObject) {
    const moving = !Number.isInteger(person.x) || !Number.isInteger(person.y);
    const start = moving ? person.path[0] : person;
    if (!start) return null;
    const goals: Cell[] = [];
    const centerX = Math.round(animal.x),
      centerY = Math.round(animal.y);
    for (let dy = -BOW_RANGE; dy <= BOW_RANGE; dy++)
      for (let dx = -BOW_RANGE; dx <= BOW_RANGE; dx++) {
        const cell = { x: centerX + dx, y: centerY + dy };
        if (dist(cell, animal) <= BOW_RANGE) goals.push(cell);
      }
    const path = findPathToAny(this.world, this.blocked, start, goals, person.size);
    return path && (moving ? [start, ...path] : path);
  }
  private advanceHunt(
    person: Settler,
    job: Job,
    animal: WorldObject | undefined,
    dt: number,
    onShot?: BowShot,
  ) {
    if (
      !isHuntTarget(animal) ||
      (!this.autoHunt && !hasBow(person)) ||
      (this.campaign?.mission &&
        (!this.autoHunt || enchanted(animal.kind)) &&
        !ammunition(person, enchanted(animal.kind)))
    ) {
      this.cancelJob(person);
      person.workStatus = undefined;
      return;
    }

    const moving = !Number.isInteger(person.x) || !Number.isInteger(person.y);
    if (dist(person, animal) > BOW_RANGE) {
      person.workStatus = 'Blíží se ke kořisti';
      const destination = person.path.at(-1);
      if (destination && dist(destination, animal) <= BOW_RANGE) return;
      const path = this.huntPath(person, animal);
      if (path) person.path = path;
      else {
        this.cancelJob(person);
        person.workStatus = 'Ke kořisti není cesta';
      }
      return;
    }
    if (moving) {
      person.path = person.path.slice(0, 1);
      return;
    }
    person.path = [];
    person.workStatus = this.has(person, 'crossbow') ? 'Míří kuší' : 'Míří lukem';
    job.working = true;
    job.progress -= workTime(person, 'hunt', job.progress, dt);
    if (job.progress > 0) return;

    job.progress = BOW_SHOT_SECONDS;
    const shot =
      this.campaign?.mission && (!this.autoHunt || enchanted(animal.kind))
        ? ammunition(person, enchanted(animal.kind))
        : undefined;
    if (shot) {
      shot.quantity--;
      this.clean(person);
      person.equipment = person.equipment?.filter((i) => i.quantity > 0);
      if (!ammunition(person, enchanted(animal.kind))) {
        this.cancelJob(person);
        person.workStatus = 'Vystřelil poslední šíp';
      }
    }
    const damage = (this.has(person, 'crossbow') ? 90 : BOW_DAMAGE) * (person.warrior ? 2 : 1);
    animal.health = Math.max(0, (animal.health ?? animalTraits(animal.kind).maxHealth) - damage);
    if (animal.health === 0) {
      if (iceGuard(animal.kind)) {
        if (animal.kind === 'polarBear') {
          animal.tamedBy = person.id;
          animal.health = animalTraits(animal.kind).maxHealth;
        } else this.world.objects = this.world.objects.filter((o) => o !== animal);
        this.cancelJob(person);
        person.workStatus = animal.tamedBy ? 'Zlomil kouzlo' : 'Porazil protivníka';
        onShot?.(person, animal, shot?.kind === 'poisonArrow');
        return;
      }
      this.world.objects = this.world.objects.filter((object) => object !== animal);
      if (this.autoHunt)
        for (const entry of this.livestockTargets()) {
          if (entry.animal !== animal) continue;
          const building = entry.building;
          building.animals = building.animals!.filter((resident) => resident.id !== animal.id);
          if (building.donkeyTraining?.animalId === animal.id) building.donkeyTraining = undefined;
          break;
        }
      this.dropItems(
        { x: Math.round(animal.x), y: Math.round(animal.y) },
        animal.kind === 'snake' && this.campaign?.mission === 6
          ? [{ kind: 'snakeSkin', quantity: 1 }]
          : [{ kind: 'meat', quantity: 3 }],
        animal.id,
      );
      this.cancelJob(person);
      person.workStatus = `Úlovek · ${objectName(animal)}`;
    }
    onShot?.(person, animal, shot?.kind === 'poisonArrow');
  }
  targetBuilding(person: Settler, building: Building) {
    if (!this.allowsAction('build')) return;
    this.buildingTargets.set(person.id, building.id);
    this.choose(person);
  }
  targetDrop(person: Settler, index: number) {
    if (!this.allowsAction('carry')) return;
    this.setAction(person, 'carry');
    this.groundTargets.set(person.id, index);
    this.choose(person);
  }
  terrainChangeAt(cell: Cell): TerrainChange | undefined {
    if (!Number.isInteger(cell.x) || !Number.isInteger(cell.y)) return;
    const tile = this.world.tileAt(cell.x, cell.y);
    if (
      !tile ||
      this.blocked.has(key(cell)) ||
      this.drops.some(
        (drop) =>
          Math.round(drop.x) === cell.x &&
          Math.round(drop.y) === cell.y &&
          drop.items.some((item) => item.quantity > 0),
      )
    )
      return;
    if (tile.terrain === 'grass' || tile.terrain === 'sand')
      return { x: cell.x, y: cell.y, terrain: 'shallows' };
    if (
      tile.terrain !== 'sea' ||
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => walkable(this.world, this.blocked, { x: cell.x + dx, y: cell.y + dy }))
    )
      return { x: cell.x, y: cell.y, terrain: 'grass' };
  }
  targetTerrain(person: Settler, cell: Cell) {
    const change = this.terrainChangeAt(cell);
    if (!change || isCarrier(person) || person.health <= 0 || !this.allowsAction('terrain'))
      return false;
    this.setAction(person, 'terrain');
    this.terrainTargets.set(person.id, change);
    this.choose(person);
    return true;
  }
  private assignTerrain(person: Settler) {
    const change = this.terrainTargets.get(person.id);
    if (change && this.assign(person, 'terrain', key(change), change)) return;
    this.terrainTargets.delete(person.id);
    person.workStatus = 'K políčku není cesta';
  }
  private applyTerrainChange(edit: TerrainChange) {
    const tile = this.world.tileAt(edit.x, edit.y);
    if (!tile) return;
    tile.terrain = edit.terrain;
    this.terrainEdits.set(key(edit), edit);
    this.terrainRevision++;
  }
  private advanceTerrain(person: Settler, job: Job, dt: number) {
    const change = this.terrainTargets.get(person.id);
    if (
      !change ||
      this.terrainChangeAt(change)?.terrain !== change.terrain ||
      !this.has(person, 'spade')
    ) {
      this.terrainTargets.delete(person.id);
      this.cancelJob(person);
      person.workStatus = 'Úprava terénu se zastavila';
      return;
    }
    if (person.path.length) {
      person.workStatus = 'Jde upravit terén';
      return;
    }
    if (dist(person, change) > 1.15 || dist(person, change) < 0.1) {
      if (!this.approach(person, change, true)) {
        this.terrainTargets.delete(person.id);
        this.cancelJob(person);
        person.workStatus = 'K políčku není cesta';
      }
      return;
    }
    job.working = true;
    job.progress = workProgress(person, 'terrain', job.progress, days(1), dt);
    person.workStatus = `${change.terrain === 'grass' ? 'Zasypává vodu' : 'Hloubí vodu'} · ${Math.min(100, Math.round(job.progress * 100))} %`;
    if (job.progress >= 1) {
      this.applyTerrainChange(change);
      this.terrainTargets.delete(person.id);
      this.cancelJob(person);
      person.workStatus = 'Terén upraven';
    }
  }
  private needsCargo(building: Building, person: Settler): boolean {
    return this.logisticsSystem.needsCargo(building, person);
  }
  private missing(building: Building, kind: string): number {
    return this.logisticsSystem.missing(building, kind);
  }
  private has(person: Settler, kind: string): boolean {
    return this.logisticsSystem.has(person, kind);
  }
  private free(person: Settler): number {
    return this.logisticsSystem.free(person);
  }
  private add(person: Settler, kind: string, quantity: number): number {
    return this.logisticsSystem.add(person, kind, quantity);
  }
  private clean(person: Settler): void {
    return this.logisticsSystem.clean(person);
  }
  private dropItems(position: Cell, items: InventoryItem[], ownerId: string): void {
    return this.logisticsSystem.dropItems(position, items, ownerId);
  }
  private putDown(person: Settler, predicate: (item: InventoryItem) => boolean): void {
    return this.logisticsSystem.putDown(person, predicate);
  }
  private enforceCapacity(person: Settler): void {
    return this.logisticsSystem.enforceCapacity(person);
  }
  private sites(person: Settler): Building[] {
    return this.logisticsSystem.sites(person);
  }
  private stores(person: Settler): Storage[] {
    return this.logisticsSystem.stores(person);
  }
  private canDeliver(kind: string, person?: Settler): boolean {
    return this.logisticsSystem.canDeliver(kind, person);
  }
  private fetchGround(
    person: Settler,
    kind?: string | undefined,
    goal?: Building | undefined,
  ): boolean {
    return this.logisticsSystem.fetchGround(person, kind, goal);
  }
  private fetchForSite(person: Settler): boolean {
    return this.logisticsSystem.fetchForSite(person);
  }
  private returnTools(person: Settler, keep?: string | undefined): boolean {
    return this.logisticsSystem.returnTools(person, keep);
  }
  private resourceAction(object: WorldObject, person: Settler): WorkAction {
    if (object.kind === 'queen') return 'catch';
    if (object.category === 'animals') return person.action === 'catch' ? 'catch' : 'hunt';
    if (object.category === 'berries') return 'gather';
    return object.category === 'trees' ? 'chop' : object.category === 'rocks' ? 'stone' : 'mine';
  }
  private cancelJob(person: Settler) {
    if (this.jobs.get(person.id)?.kind === 'shelter') person.study = undefined;
    this.jobs.delete(person.id);
    person.path =
      Number.isInteger(person.x) && Number.isInteger(person.y) ? [] : person.path.slice(0, 1);
    this.nextScan.set(person.id, 0);
  }
  update(dt: number, advanceAnimals = true, onShot?: BowShot) {
    if (this.voyageComplete) return;
    this.campaign?.advance(this.people, this);
    this.stableSystem.updateEscorts(dt);
    this.clock += dt;
    this.updateProduction(dt);
    this.updateDonkeyTraining(dt);
    if (advanceAnimals) this.updateLivestock(dt);
    for (const person of [...this.people]) {
      if (this.stableSystem.isEscorting(person)) continue;
      if (isCarrier(person) && person.health <= 0) {
        this.removeCarrier(person.id);
        continue;
      }
      this.enforceCapacity(person);
      if (person.health <= 0) {
        this.jobs.delete(person.id);
        this.resourceTargets.delete(person.id);
        person.study = undefined;
        continue;
      }
      if (this.autoHunt && !isCarrier(person)) {
        let hunt = this.jobs.get(person.id);
        if (person.tower || person.sheltered || (hunt && hunt.kind !== 'hunt')) {
          this.setAction(person, person.action ?? 'move');
          hunt = undefined;
        }
        if (!hunt && this.clock >= (this.nextScan.get(person.id) ?? 0)) {
          this.chooseAutoHunt(person);
          hunt = this.jobs.get(person.id);
        }
        if (hunt) {
          hunt.working = false;
          this.advanceHunt(person, hunt, this.huntPrey(hunt.target), dt, onShot);
        }
        continue;
      }
      if (person.tower) {
        person.workStatus = 'Hlídá ze strážní věže';
        continue;
      }
      if (person.sheltered) {
        const house = this.buildings.find((building) => building.id === person.sheltered);
        if (house?.kind === 'school' && person.study) {
          const skill = person.study;
          practiceSkill(person, skill, dt * studySpeed(house.upgraded));
          if (canStudySkill(person, skill)) person.workStatus = `Studuje · ${SKILL_NAMES[skill]}`;
          else this.setAction(person, 'move');
          continue;
        }
        const maximum = actorMaxHealth(person);
        if (house?.kind === 'herbalist') {
          person.health = Math.min(maximum, person.health + (dt * maximum) / days(1));
          person.workStatus = 'Léčí se v bylinkářství';
          if (person.health >= maximum) this.setAction(person, 'move');
          continue;
        }
        if (house?.kind === 'house' && house.progress >= 1 && person.health < maximum) {
          person.health = Math.min(
            maximum,
            person.health + (dt * maximum) / HOUSE_RECOVERY_SECONDS,
          );
        }
        if (person.action === 'auto' && this.clock >= (this.nextScan.get(person.id) ?? 0))
          this.scanForWork(person);
        if (person.sheltered) {
          person.workStatus = person.health < maximum ? 'Zotavuje se v domě' : 'Schovaný v domě';
          continue;
        }
      } else if (
        person.action === 'auto' &&
        this.jobs.get(person.id)?.kind === 'shelter' &&
        this.clock >= (this.nextScan.get(person.id) ?? 0)
      ) {
        this.scanForWork(person);
      }
      let job = this.jobs.get(person.id);
      if (job) job.working = false;
      if (!job) {
        if (person.path.length || this.clock < (this.nextScan.get(person.id) ?? 0)) continue;
        this.scanForWork(person);
        job = this.jobs.get(person.id);
        if (!job) {
          person.workStatus ??=
            person.action && person.action !== 'move' ? 'Čeká na dostupnou práci' : 'Čeká na pokyn';
          continue;
        }
      }
      if (job.kind === 'hunt') {
        this.advanceHunt(
          person,
          job,
          this.world.objects.find((o) => o.id === job.target),
          dt,
          onShot,
        );
        continue;
      }
      if (job.kind === 'terrain') {
        this.advanceTerrain(person, job, dt);
        continue;
      }
      const building = this.buildings.find((b) => b.id === job!.target),
        storage = this.storages.find((s) => s.id === job!.target);
      const object = this.world.objects.find((o) => o.id === job!.target),
        drop =
          job.kind === 'loot' ||
          ((job.kind === 'equip' || job.kind === 'tool') && job.source === 'ground')
            ? this.drops[Number(job.target)]
            : undefined;
      const target = building ?? storage ?? object ?? drop;
      const goal = job.goal ? this.buildings.find((b) => b.id === job!.goal) : undefined;
      if (!target || (job.goal && (!goal || !this.missing(goal, job.item!)))) {
        this.cancelJob(person);
        continue;
      }
      if (
        job.kind === 'tool' &&
        (job.source === 'ground'
          ? !drop?.items.some((item) => item.kind === job!.tool && item.quantity > 0)
          : (storage?.items[job.tool!] ?? 0) <= 0)
      ) {
        this.cancelJob(person);
        continue;
      }
      if (
        job.kind === 'equip' &&
        ((person.equipment?.length ?? 0) > 0 ||
          (job.source === 'storage'
            ? (storage?.items.armor ?? 0) < 1
            : !drop?.items.some((i) => i.kind === 'armor' && i.quantity > 0)))
      ) {
        this.cancelJob(person);
        continue;
      }
      if (job.kind === 'resource' && job.item && object && resourceProduct(object) !== job.item) {
        this.cancelJob(person);
        continue;
      }
      if (
        job.kind === 'resource' &&
        job.reserve &&
        job.item &&
        (!this.reserveDemand[job.item] || !this.logisticsSystem.canStoreReserve(job.item))
      ) {
        this.cancelJob(person);
        continue;
      }
      if (job.kind === 'supply' && !this.needsCargo(building!, person)) {
        this.cancelJob(person);
        continue;
      }
      if (job.kind === 'equip' && person.path.length) {
        person.workStatus = 'Jde si obléct brnění';
        continue;
      }
      if (person.path.length) {
        person.workStatus =
          person.study && job.kind === 'shelter'
            ? 'Jde studovat'
            : job.kind === 'supply'
              ? building?.shipCargo
                ? 'Nese zásoby na loď'
                : 'Nese materiál na stavbu'
              : job.kind === 'deposit'
                ? job.onlyTools
                  ? 'Vrací nástroje do skladu'
                  : 'Nese náklad do skladu'
                : job.kind === 'tool'
                  ? `Jde pro ${toolName(job.tool!)}`
                  : job.kind === 'loot'
                    ? 'Jde vyzvednout předměty'
                    : job.kind === 'withdraw'
                      ? 'Jde pro materiál do skladu'
                      : job.kind === 'shelter' && person.action === 'auto'
                        ? 'Jde si odpočinout do domu'
                        : 'Jde k úkolu';
        continue;
      }
      const atTarget =
        building?.kind === 'harbor'
          ? harborAccess(this.world, this.blocked, building).some(
              (cell) => cell.x === person.x && cell.y === person.y,
            )
          : dist(person, target) <= 1.15;
      if (!atTarget) {
        if (!this.approach(person, target)) this.cancelJob(person);
        continue;
      }
      if (job.kind === 'extract' || job.kind === 'train') {
        const mining = job.kind === 'extract';
        if (
          !building ||
          building.progress < 1 ||
          (mining
            ? building.kind !== 'mine' || !mineProducts(building).includes(job.item!)
            : building.kind !== 'armory' || !storage?.items.sword)
        ) {
          this.cancelJob(person);
          continue;
        }
        job.progress = workProgress(person, mining ? 'mine' : 'hunt', job.progress, days(1), dt);
        job.working = true;
        person.workStatus =
          (mining ? 'Těží v dole' : 'Cvičí se v boji') +
          ' · ' +
          Math.round(job.progress * 100) +
          ' %';
        if (job.progress >= 1) {
          if (mining) {
            this.dropItems(
              factoryEntrance(building),
              [{ kind: job.item!, quantity: 1 }],
              building.id,
            );
            job.progress = 0;
          } else {
            storage!.items.sword--;
            person.warrior = true;
            this.setAction(person, 'move');
          }
        }
        continue;
      }
      if (job.kind === 'equip') {
        if (job.source === 'storage') storage!.items.armor--;
        else {
          drop!.items.find((i) => i.kind === 'armor' && i.quantity > 0)!.quantity--;
          drop!.items = drop!.items.filter((i) => i.quantity > 0);
        }
        this.putOnArmor(person);
        this.jobs.delete(person.id);
        person.workStatus = 'Oblékl si brnění';
      } else if (job.kind === 'supply') {
        const materials = deliveryMaterials(building!)!;
        for (const item of person.inventory) {
          const amount = Math.min(item.quantity, this.missing(building!, item.kind));
          if (amount) {
            materials[item.kind] = (materials[item.kind] ?? 0) + amount;
            item.quantity -= amount;
          }
        }
        this.clean(person);
        this.jobs.delete(person.id);
        this.choose(person);
      } else if (job.kind === 'deposit') {
        for (const item of person.inventory) {
          if (item.kind === job.tool || (job.onlyTools && !isTool(item.kind))) continue;
          const amount = Math.min(item.quantity, storageRoom(storage!, item.kind));
          if (amount <= 0) continue;
          storage!.items[item.kind] = (storage!.items[item.kind] ?? 0) + amount;
          item.quantity -= amount;
        }
        this.clean(person);
        this.jobs.delete(person.id);
        this.nextScan.set(person.id, 0);
        person.workStatus = 'Uložil předměty';
      } else if (job.kind === 'withdraw' || job.kind === 'tool') {
        const kind = job.kind === 'tool' ? job.tool! : job.item!;
        if (job.kind === 'tool' && job.source === 'ground') {
          const item = drop!.items.find((item) => item.kind === kind && item.quantity > 0)!;
          item.quantity -= stowArrows(person, kind, item.quantity) || this.add(person, kind, 1);
          drop!.items = drop!.items.filter((item) => item.quantity > 0);
        } else {
          const limit =
            job.kind === 'tool'
              ? quiverSpace(person, kind) || 1
              : goal
                ? this.missing(goal, kind)
                : this.free(person);
          const available = this.logisticsSystem.withdrawableStock(storage!, kind, goal);
          const amount =
            (job.kind === 'tool' && stowArrows(person, kind, Math.min(available, limit))) ||
            this.add(person, kind, Math.min(available, limit));
          storage!.items[kind] = (storage!.items[kind] ?? 0) - amount;
        }
        this.jobs.delete(person.id);
        this.nextScan.set(person.id, 0);
      } else if (job.kind === 'loot') {
        const construction = this.constructionDemand,
          factory = this.factoryDemand,
          reserve = this.reserveDemand;
        const automaticPickup =
          !job.item && this.groundTargets.get(person.id) !== Number(job.target);
        for (const item of [...drop!.items].sort((a, b) =>
          compareEconomicDemand(a.kind, b.kind, construction, factory, reserve),
        )) {
          if (job.item && item.kind !== job.item) continue;
          if (automaticPickup && !this.canDeliver(item.kind, person)) continue;
          const needed = goal
            ? this.missing(goal, item.kind)
            : job.reserve
              ? (this.reserveDemand[item.kind] ?? 0)
              : item.quantity;
          const amount = this.add(person, item.kind, Math.min(item.quantity, needed));
          item.quantity -= amount;
        }
        drop!.items = drop!.items.filter((i) => i.quantity > 0);
        this.jobs.delete(person.id);
        this.nextScan.set(person.id, 0);
      } else if (job.kind === 'shelter') {
        if (building?.kind === 'school') {
          if (person.study) person.sheltered = building.id;
        } else if (
          this.people.filter((p) => p.sheltered === building!.id || p.tower === building!.id)
            .length <
          (building!.kind === 'tower'
            ? TOWER_CAPACITY
            : buildingCapacity('house', building!.upgraded))
        ) {
          if (building!.kind === 'tower') {
            if (!hasBow(person)) {
              this.jobs.delete(person.id);
              continue;
            }
            person.towerExit = { x: person.x, y: person.y };
            person.x = building!.x;
            person.y = building!.y;
            person.tower = building!.id;
            person.path = [];
            person.action = 'move';
          } else {
            if (building!.kind !== 'herbalist' && person.action !== 'auto') {
              this.putDown(person, () => true);
              person.action = 'move';
            }
            person.sheltered = building!.id;
          }
        }
        this.jobs.delete(person.id);
      } else if (job.kind === 'build') {
        const work = building && constructionWork(building);
        if (!this.has(person, 'hammer') || !work) {
          this.jobs.delete(person.id);
          continue;
        }
        if (
          !Object.entries(constructionCost(building!)).every(
            ([kind, n]) => (work.materials[kind] ?? 0) >= n,
          )
        ) {
          this.jobs.delete(person.id);
          this.nextScan.set(person.id, 0);
          person.workStatus = 'Čeká na stavební materiál';
          continue;
        }
        const buildingShip = building!.ship === work;
        work.progress = workProgress(
          person,
          'build',
          work.progress,
          days(buildingShip ? 8 : 3),
          dt,
        );
        job.working = true;
        person.workStatus = `${buildingShip ? 'Staví loď' : building!.upgrade ? 'Vylepšuje' : 'Staví'} · ${Math.round(work.progress * 100)} %`;
        if (work.progress >= 1) {
          this.jobs.delete(person.id);
          const kind = building!.kind;
          if (buildingShip) building!.shipCargo = {};
          else if (building!.upgrade) {
            delete building!.upgrade;
            building!.upgraded = true;
            if (storage && (kind === 'warehouse' || kind === 'pantry'))
              storage.capacity = buildingCapacity(kind, true);
          } else if (kind === 'warehouse' || kind === 'pantry')
            this.storages.push({
              id: building!.id,
              x: building!.x,
              y: building!.y,
              capacity: buildingCapacity(kind),
              items: {},
              size: FOOTPRINTS[kind],
              ...(kind === 'pantry' ? { pantry: true } : {}),
            });
        }
      } else {
        const action = this.resourceAction(object!, person),
          required = toolFor(action);
        if (required && !this.has(person, required)) {
          this.jobs.delete(person.id);
          this.nextScan.set(person.id, 0);
          continue;
        }
        if (object!.category === 'rocks' && person.action === 'mine') {
          this.jobs.delete(person.id);
          continue;
        }
        job.working = true;
        const duration =
          object!.category === 'minerals'
            ? MINERAL_MINING_SECONDS
            : days(action === 'gather' ? 0.25 : 1);
        job.progress = isSkill(action)
          ? workProgress(person, action, job.progress, duration, dt)
          : job.progress + dt / duration;
        person.workStatus = `${ACTIONS[action]} · ${Math.min(100, Math.round(job.progress * 100))} %`;
        if (job.progress >= 1) {
          if (action === 'gather') {
            const berries = object!.berries ?? 0;
            const available = job.reserve ? Math.min(1, Math.floor(berries)) : Math.floor(berries);
            object!.berries = berries - this.add(person, 'berries', available);
            this.jobs.delete(person.id);
            this.choose(person);
            continue;
          }
          if (action === 'catch') {
            if (object!.kind === 'queen') {
              if (
                this.campaign?.mission === 4 &&
                !this.cobraCount &&
                !object!.tamedBy &&
                this.has(person, 'rope')
              ) {
                object!.tamedBy = person.id;
                this.campaign.complete = true;
              }
              this.setAction(person, 'move');
              continue;
            }
            const captured = this.capture(person, object!);
            this.jobs.delete(person.id);
            this.nextScan.set(person.id, 0);
            if (captured) {
              person.workStatus = 'Vede zvíře do stáje';
            } else person.workStatus = 'Čeká na volnou ohradu ve stáji';
            continue;
          }
          if (object!.category === 'minerals') {
            const mineral = extractMineral(object!);
            if (mineral) {
              this.dropItems(object!, [{ kind: mineral, quantity: 1 }], object!.id);
              this.harvestPiles.set(person.id, this.drops.length - 1);
            }
            this.jobs.delete(person.id);
            this.choose(person);
            continue;
          }
          const kind =
            object!.category === 'trees'
              ? 'wood'
              : object!.category === 'rocks'
                ? 'stone'
                : object!.category === 'animals'
                  ? 'meat'
                  : object!.kind;
          this.dropItems(object!, [{ kind, quantity: kind === 'wood' ? 5 : 3 }], object!.id);
          this.harvestPiles.set(person.id, this.drops.length - 1);
          this.world.objects = this.world.objects.filter((o) => o.id !== object!.id);
          this.blocked.delete(`${object!.x},${object!.y}`);
          this.jobs.delete(person.id);
          this.choose(person);
        }
      }
    }
  }
  private scanForWork(person: Settler) {
    this.nextScan.set(person.id, this.clock + 1);
    this.choose(person);
  }
  private choose(person: Settler): void {
    if (person.action === 'terrain' && !this.terrainTargets.has(person.id)) {
      person.workStatus ??= 'Vyber políčko k úpravě';
      return;
    }
    this.workerSystem.choose(person);
    if (person.action !== 'auto' || person.sheltered || this.jobs.has(person.id)) return;
    const houses = this.buildings
      .filter((building) => building.kind === 'house' && building.progress >= 1)
      .sort((a, b) => dist(person, a) - dist(person, b));
    for (const house of houses)
      if (!this.entryBlockReason(person, house) && this.assign(person, 'shelter', house.id, house))
        return;
  }
}
