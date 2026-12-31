import { corralBlock, corralCapacity } from './corral-layout';
import type { CorralAnimalState } from './corral-simulation';
import { days } from './game-time';
import { HARBOR_SIZE, SHIP_COST, VOYAGE_SUPPLIES } from './harbor';
import type { ItemKind } from './item-types';
import { FACTORIES, type FactoryKind } from './production';
import type { Cell, InventoryItem, WorkAction } from './settlers';
import type { Species } from './world';
export const ACTIONS: Partial<Record<WorkAction, string>> = {
  move: 'Pohyb',
  chop: 'Pokácat strom',
  stone: 'Vytěžit kámen',
  catch: 'Chytit zvíře',
  gather: 'Sbírat bobule',
  mine: 'Vytěžit nerost',
  build: 'Stavět',
  terrain: 'Úprava terénu',
  carry: 'Nosit předměty',
  auto: 'Automatika',
};
export const ITEMS: Record<string, string> = {
  wood: 'Dřevo',
  stone: 'Kámen',
  meat: 'Maso',
  berries: 'Bobule',
  iron: 'Železo',
  coal: 'Uhlí',
  gold: 'Zlato',
  goldBrick: 'Zlatá cihla',
  axe: 'Sekera',
  pickaxe: 'Krumpáč',
  hammer: 'Kladivo',
  spade: 'Rýč',
  rope: 'Lano',
  steel: 'Ocel',
  sword: 'Meč',
  shield: 'Štít',
  bow: 'Luk',
  arrow: 'Šíp',
  poison: 'Jed',
  poisonArrow: 'Otrávený šíp',
  snakeSkin: 'Hadí kůže',
  quiver: 'Toulec',
  crossbow: 'Kuš',
  armor: 'Brnění',
} satisfies Record<ItemKind, string>;
export type BuildingKind =
  | 'house'
  | 'warehouse'
  | 'pantry'
  | 'market'
  | 'school'
  | 'tower'
  | 'stable'
  | 'herbalist'
  | 'mine'
  | 'harbor'
  | FactoryKind;
export const COSTS: Record<BuildingKind, { wood: number; stone: number }> = {
  herbalist: { wood: 2, stone: 1 },
  mine: { wood: 3, stone: 2 },
  armory: { wood: 3, stone: 3 },
  tailor: { wood: 3, stone: 2 },
  house: { wood: 2, stone: 1 },
  warehouse: { wood: 3, stone: 2 },
  pantry: { wood: 3, stone: 2 },
  market: { wood: 5, stone: 3 },
  tower: { wood: 2, stone: 2 },
  stable: { wood: 6, stone: 5 },
  foundry: { wood: 4, stone: 6 },
  toolshop: { wood: 5, stone: 4 },
  smithy: { wood: 4, stone: 5 },
  charcoal: { wood: 3, stone: 2 },
  school: { wood: 5, stone: 4 },
  harbor: { wood: 6, stone: 4 },
};
export const BUILDING_NAMES: Record<BuildingKind, string> = {
  herbalist: 'Bylinkářství',
  mine: 'Důl',
  house: 'Dům',
  warehouse: 'Skladiště',
  pantry: 'Spižírna',
  market: 'Obchodní centrum',
  tower: 'Strážní věž',
  stable: 'Stáj',
  school: 'Škola',
  harbor: 'Přístaviště',
  ...FACTORIES,
};
export const FOOTPRINTS: Record<BuildingKind, number> = {
  herbalist: 3,
  mine: 3,
  armory: 3,
  tailor: 3,
  house: 2,
  warehouse: 3,
  pantry: 2,
  market: 3,
  tower: 1,
  stable: 3,
  foundry: 3,
  toolshop: 3,
  smithy: 3,
  charcoal: 3,
  school: 3,
  harbor: HARBOR_SIZE,
};
export const CORRAL_COST = 3;
export const CAPACITY_UPGRADES = {
  house: { base: 2, upgraded: 4, cost: { wood: 4, stone: 2 } },
  warehouse: { base: 100, upgraded: 200, cost: { wood: 6, stone: 4 } },
  pantry: { base: 30, upgraded: 60, cost: { wood: 4, stone: 3 } },
  school: { base: 2, upgraded: 4, cost: { wood: 8, stone: 6 } },
} as const;
export function isUpgradeable(kind: string): kind is keyof typeof CAPACITY_UPGRADES {
  return Object.prototype.hasOwnProperty.call(CAPACITY_UPGRADES, kind);
}
export function buildingCapacity(kind: keyof typeof CAPACITY_UPGRADES, upgraded = false) {
  const capacity = CAPACITY_UPGRADES[kind];
  return upgraded ? capacity.upgraded : capacity.base;
}
export const DONKEY_TRAINING_TIME = days(3);
export interface Livestock {
  id: string;
  kind: Species;
  sex: 'male' | 'female';
  age: number;
  health: number;
  variant?: number;
  x?: number;
  y?: number;
  motherId?: string;
  size?: number;
  state?: CorralAnimalState;
  hearts?: number;
  hunger?: number;
  thirst?: number;
  fear?: number;
  fatigue?: number;
  pregnancy?: number | null;
  breedingCooldown?: number;
}
export function stableBase(x: number, y: number): Cell[] {
  return Array.from({ length: 6 }, (_, i) => ({ x: x + (i % 3), y: y + Math.floor(i / 3) }));
}
export function initialCorral(x: number, y: number): Cell[] {
  return corralBlock(x, y);
}
export function footprint(kind: BuildingKind, x: number, y: number) {
  if (kind === 'stable') return [...stableBase(x, y), ...initialCorral(x, y)];
  const size = FOOTPRINTS[kind];
  return Array.from({ length: size * size }, (_, i) => ({
    x: x + (i % size),
    y: y + Math.floor(i / size),
  }));
}
export function targetSize(target: Cell) {
  const shaped = target as Cell & { kind?: Building['kind']; size?: number };
  return shaped.size ?? (shaped.kind ? FOOTPRINTS[shaped.kind] : undefined) ?? 1;
}
export interface ConstructionWork {
  progress: number;
  materials: Record<string, number>;
}
export interface Building extends Cell, ConstructionWork {
  incomingAnimals?: number;
  id: string;
  kind: BuildingKind;
  upgraded?: true;
  upgrade?: ConstructionWork;
  ship?: ConstructionWork;
  shipCargo?: Record<string, number>;
  production?: { item: string; remaining: number; waiting?: boolean }[];
  corral?: Cell[];
  animals?: Livestock[];
  donkeyTraining?: { animalId: string; remaining: number };
}
export const buildingName = (building: Pick<Building, 'kind' | 'upgraded'>) =>
  building.kind === 'school' && building.upgraded ? 'Akademie' : BUILDING_NAMES[building.kind];
export interface Storage extends Cell {
  id: string;
  capacity: number;
  items: Record<string, number>;
  factory?: FactoryKind;
  pantry?: true;
  size?: number;
}
export function constructionWork(
  building: Pick<Building, 'progress' | 'materials' | 'upgrade' | 'ship'>,
) {
  if (building.progress < 1) return building;
  if (building.ship && building.ship.progress < 1) return building.ship;
  return building.upgrade;
}
export function constructionCost(building: Building): Readonly<Record<string, number>> {
  if (building.progress >= 1 && building.ship && building.ship.progress < 1) return SHIP_COST;
  return building.upgrade && isUpgradeable(building.kind)
    ? CAPACITY_UPGRADES[building.kind].cost
    : COSTS[building.kind];
}
export function deliveryMaterials(building: Building) {
  return constructionWork(building)?.materials ?? building.shipCargo;
}
export function deliveryCost(building: Building) {
  return constructionWork(building)
    ? constructionCost(building)
    : building.shipCargo
      ? VOYAGE_SUPPLIES
      : undefined;
}
export function demolitionRefund(building: Building): InventoryItem[] {
  let materials: Record<string, number>;
  if (building.progress >= 1) {
    materials = { ...COSTS[building.kind] };
    if (building.kind === 'stable')
      materials.wood += Math.max(0, corralCapacity(building) - 1) * CORRAL_COST;
    if (building.upgraded && isUpgradeable(building.kind)) {
      const { wood, stone } = CAPACITY_UPGRADES[building.kind].cost;
      materials.wood += wood;
      materials.stone += stone;
    }
    if (building.upgrade) {
      materials.wood += building.upgrade.materials.wood ?? 0;
      materials.stone += building.upgrade.materials.stone ?? 0;
    }
    if (building.ship)
      for (const [kind, quantity] of Object.entries(building.ship.materials))
        materials[kind] = (materials[kind] ?? 0) + quantity;
  } else materials = building.materials;
  return Object.entries(materials)
    .map(([kind, quantity]) => ({ kind, quantity: Math.floor(quantity / 2) }))
    .filter((item) => item.quantity > 0);
}
export interface Job {
  kind:
    | 'extract'
    | 'train'
    | 'resource'
    | 'terrain'
    | 'hunt'
    | 'build'
    | 'supply'
    | 'deposit'
    | 'shelter'
    | 'loot'
    | 'withdraw'
    | 'tool'
    | 'equip';
  target: string;
  progress: number;
  tool?: string;
  working?: boolean;
  item?: string;
  goal?: string;
  onlyTools?: boolean;
  reserve?: boolean;
  source?: 'ground' | 'storage';
}
