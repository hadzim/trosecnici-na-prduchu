import { bodySize, fitsUnderTree } from './body-size';
import { equipped, startingEquipment } from './equipment';
import { PathQueue } from './path-queue';
import type { Skill, SkillPractice } from './skills';
import type { World } from './world';

export interface Cell {
  x: number;
  y: number;
}
export interface InventoryItem {
  kind: string;
  quantity: number;
}
export interface DeathSite extends Cell {
  ownerId: string;
  items: InventoryItem[];
}
export type WorkAction =
  | 'move'
  | 'chop'
  | 'stone'
  | 'hunt'
  | 'catch'
  | 'gather'
  | 'mine'
  | 'build'
  | 'terrain'
  | 'carry'
  | 'auto';
export const CARRY_CAPACITY = 2;
export const TOOL_KINDS = ['axe', 'pickaxe', 'hammer', 'rope', 'spade'] as const;
export const inventoryCount = (person: Pick<Settler, 'inventory'>) =>
  person.inventory.reduce((sum, item) => sum + item.quantity, 0);
export const APPEARANCES = [
  'ninja',
  'armor',
  'blond-shirt',
  'blue-dress',
  'brown-shorts',
  'red-dress',
  'pink-dress',
  'unicorn-mask',
  'feather-headband',
  'donkey',
] as const;
export type Appearance = (typeof APPEARANCES)[number];
export interface Settler extends Cell {
  warrior?: true;
  lives?: number;
  waitingForAnimal?: boolean;
  kind?: 'donkey-carrier';
  size: number;
  id: string;
  name: string;
  description: string;
  color: number;
  appearance: Appearance;
  path: Cell[];
  health: number;
  spawn: Cell;
  inventory: InventoryItem[];
  equipment?: InventoryItem[];
  skills?: SkillPractice;
  study?: Skill;
  tower?: string;
  towerExit?: Cell;
  action?: WorkAction;
  sheltered?: string;
  workStatus?: string;
}
export const isCarrier = (person: Pick<Settler, 'kind'>) => person.kind === 'donkey-carrier';
export const actorMaxHealth = (person: Pick<Settler, 'kind' | 'equipment'>) =>
  isCarrier(person) ? 75 : equipped(person, 'armor') ? 300 : 100;
export const SETTLER_PROFILES = [
  {
    name: 'Jáchym',
    appearance: 'ninja',
    color: 0xe1d4b2,
    description:
      'Zvědavý průzkumník, který za každým stromem tuší nové dobrodružství. Z lodi zachránil kompas a je přesvědčený, že na ostrově někde spí drak.',
  },
  {
    name: 'Kryštof',
    appearance: 'armor',
    color: 0x5ca8d0,
    description:
      'Šikovný vynálezce s kapsami plnými provázků a podivných součástek. Už plánuje první domek, jen se ještě rozhoduje, jestli potřebuje tajný vchod.',
  },
  {
    name: 'Éďa',
    appearance: 'blond-shirt',
    color: 0x9b68cb,
    description:
      'Veselý dobrodruh, kterého poznáš podle smíchu a kručení v břiše. Sní o ostrovní kuchyni, kde budou bobulové koláče větší než talíře.',
  },
  {
    name: 'Štěpa',
    appearance: 'armor',
    color: 0xa184c9,
    description:
      'Neúnavný hledač pokladů, který si každý lesklý kamínek pečlivě schovává. Jednou prý najde truhlu zlata, ale zatím objevil hlavně vlastní ztracenou botu.',
  },
  {
    name: 'Anička',
    appearance: 'blue-dress',
    color: 0x508ed4,
    description:
      'Kamarádka zvířat, která už stihla pojmenovat polovinu ostrovních oveček. Věří, že i nejmrzutější divočák se jednou přijde nechat podrbat za uchem.',
  },
  {
    name: 'Justýnka',
    appearance: 'brown-shorts',
    color: 0x63b69f,
    description:
      'Odvážná průzkumnice, která v kraťasech přebrodí každý potůček. Do mapy si kreslí tajné stezky a vždycky najde cestu zpátky ke svačině.',
  },
  {
    name: 'Mirunka',
    appearance: 'red-dress',
    color: 0xd95159,
    description:
      'Veselá stavitelka s hlavou plnou nápadů. Její červené šaty jsou vidět už z dálky a každý nový domek prý potřebuje aspoň jedno tajné okénko.',
  },
  {
    name: 'Lída',
    appearance: 'pink-dress',
    color: 0xe993bf,
    description:
      'Pečlivá sběratelka mušlí a ostrovních pokladů. V růžových šatech hledá nejkrásnější místo pro zahrádku, kde jednou porostou jahody pro celou osadu.',
  },
  {
    name: 'Adinka',
    appearance: 'unicorn-mask',
    color: 0x55bea6,
    description:
      'Z lodi si zachránila masku jednorožce. Když po dešti vyjde duha, vydává se Adinka hledat, kde se dotýká ostrova.',
  },
  {
    name: 'Hynek',
    appearance: 'feather-headband',
    color: 0xc89255,
    description:
      'Hynek si schovává barevná peříčka a nejhezčí nosí v čelence. Po bouřce rád vyráží k moři zkoušet, která z jeho dřevěných lodiček dopluje nejdál.',
  },
] as const;
export const key = (cell: Cell) => `${cell.x},${cell.y}`;
export function walkable(world: World, blocked: Set<string>, cell: Cell, size = 1.5) {
  const tile = world.tileAt(cell.x, cell.y);
  const terrain = tile?.terrain;
  return (
    (tile?.elevation ?? 0) < 3 &&
    (terrain === 'grass' || terrain === 'sand' || terrain === 'shallows') &&
    (!blocked.has(key(cell)) || fitsUnderTree(world, cell, size))
  );
}
/** Buildable land excludes shallow water: foundations need dry ground. */
export function buildable(world: World, blocked: Set<string>, cell: Cell, clearBush = false) {
  const tile = world.tileAt(cell.x, cell.y);
  return (
    tile?.terrain === 'grass' && (tile.elevation ?? 0) < 3 && (clearBush || !blocked.has(key(cell)))
  );
}
export function findPath(
  world: World,
  blocked: Set<string>,
  from: Cell,
  goal: Cell,
  size = bodySize(from as Cell & { size?: number; kind?: string }),
): Cell[] | null {
  return findPathToAny(world, blocked, from, [goal], size);
}

interface PathStep {
  cell: Cell;
  parent?: PathStep;
  cost: number;
  remaining: number;
  order: number;
}

/** A* over four neighbours. The cost is travel time at a base speed of one tile per second. */
export function findPathToAny(
  world: World,
  blocked: Set<string>,
  from: Cell,
  goals: readonly Cell[],
  size = bodySize(from as Cell & { size?: number; kind?: string }),
): Cell[] | null {
  const targets = goals.filter((goal) => walkable(world, blocked, goal, size));
  if (!targets.length) return null;
  const targetKeys = new Set(targets.map(key));
  const minX = Math.min(...targets.map((cell) => cell.x));
  const maxX = Math.max(...targets.map((cell) => cell.x));
  const minY = Math.min(...targets.map((cell) => cell.y));
  const maxY = Math.max(...targets.map((cell) => cell.y));
  // Distance to the targets' bounding box at full speed is a lower bound.
  const estimate = (cell: Cell) =>
    Math.max(minX - cell.x, cell.x - maxX, 0) + Math.max(minY - cell.y, cell.y - maxY, 0);
  return findPathMatching(
    world,
    blocked,
    from,
    size,
    (cell) => targetKeys.has(key(cell)),
    estimate,
  );
}

/** Use a zero estimate when a destination is any tile matching a condition. */
export function findPathMatching(
  world: World,
  blocked: Set<string>,
  from: Cell,
  size: number,
  reached: (cell: Cell) => boolean,
  estimate: (cell: Cell) => number = () => 0,
): Cell[] | null {
  // Animals travel between tiles; round their position so the search starts on a real tile.
  const start = { x: Math.round(from.x), y: Math.round(from.y) };
  let order = 0;
  const queue = new PathQueue<PathStep>(
    (a, b) =>
      (a.cost + a.remaining - b.cost - b.remaining ||
        a.remaining - b.remaining ||
        a.order - b.order) < 0,
  );
  const costs = new Map([[key(start), 0]]);
  queue.push({ cell: start, cost: 0, remaining: estimate(start), order: order++ });
  for (let current = queue.pop(); current; current = queue.pop()) {
    const currentKey = key(current.cell);
    if (current.cost !== costs.get(currentKey)) continue;
    if (reached(current.cell)) {
      const path: Cell[] = [];
      for (let step = current; step.parent; step = step.parent) path.push(step.cell);
      return path.reverse();
    }
    const leavingCost = 0.5 / terrainSpeed(world, current.cell);
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const next = { x: current.cell.x + dx, y: current.cell.y + dy };
      if (!walkable(world, blocked, next, size)) continue;
      // Half of the step is on each tile. Average the times, not the speeds.
      const cost = current.cost + leavingCost + 0.5 / terrainSpeed(world, next);
      const nextKey = key(next);
      if (cost >= (costs.get(nextKey) ?? Infinity)) continue;
      costs.set(nextKey, cost);
      queue.push({ cell: next, parent: current, cost, remaining: estimate(next), order: order++ });
    }
  }
  return null;
}
export function landingCells(
  world: World,
  blocked: Set<string>,
  count: number,
  dryLand = false,
): Cell[] | null {
  if (!count) return [];
  const wreck = world.objects.find((object) => object.kind === 'wreck') ?? { x: 12, y: 33 };
  const candidates = world.tiles
    .filter((tile) => (!dryLand || tile.terrain !== 'shallows') && walkable(world, blocked, tile))
    .sort(
      (a, b) => Math.hypot(a.x - wreck.x, a.y - wreck.y) - Math.hypot(b.x - wreck.x, b.y - wreck.y),
    );
  for (const first of candidates) {
    const cells: Cell[] = [];
    for (const cell of candidates) {
      if (findPath(world, blocked, first, cell) !== null) cells.push(cell);
      if (cells.length === count) return cells;
    }
  }
  return null;
}

export function createSettlers(world: World, blocked: Set<string>): Settler[] {
  const cells = landingCells(world, blocked, SETTLER_PROFILES.length);
  if (!cells) throw new Error('Na ostrově chybí místo pro celou posádku.');
  return cells.map((cell, i) => createSettler(i, cell));
}
export function createSettler(i: number, cell: Cell): Settler {
  const profile = SETTLER_PROFILES[i];
  const items = startingEquipment(profile.appearance);
  const person: Settler = {
    ...profile,
    size: 1.5,
    id: `settler-${i}`,
    ...cell,
    spawn: { ...cell },
    inventory: items.filter((item) => item.kind !== 'armor'),
    equipment: items.filter((item) => item.kind === 'armor'),
    path: [],
    health: 0,
  };
  person.health = actorMaxHealth(person);
  return person;
}
export function terrainSpeed(world: Pick<World, 'tileAt'> | undefined, position: Cell) {
  const terrain = world?.tileAt(Math.round(position.x), Math.round(position.y))?.terrain;
  if (terrain === 'sand') return 0.8;
  return terrain === 'shallows' || terrain === 'pond' || terrain === 'sea' ? 0.5 : 1;
}
export function advanceSettler(
  person: Settler,
  delta: number,
  world?: Pick<World, 'tileAt'>,
  speedMultiplier = 1,
) {
  if (person.waitingForAnimal) return 0;
  if (person.health <= 0) {
    person.path = [];
    return 0;
  }
  let remaining = delta;
  while (person.path.length && remaining > 0) {
    const speed =
        1.65 *
        speedMultiplier *
        terrainSpeed(world, person) *
        (!isCarrier(person) && equipped(person, 'armor') ? 0.5 : 1),
      distance = remaining * speed;
    const next = person.path[0],
      dx = next.x - person.x,
      dy = next.y - person.y;
    const length = Math.hypot(dx, dy);
    if (distance >= length) {
      person.x = next.x;
      person.y = next.y;
      person.path.shift();
      remaining -= length / speed;
    } else {
      person.x += (dx / length) * distance;
      person.y += (dy / length) * distance;
      remaining = 0;
    }
  }
  return delta - remaining;
}

/** Preserve possessions at the exact death location before returning to the landing site. */
export function respawnSettler(person: Settler): DeathSite | null {
  if (person.health > 0) return null;
  const site: DeathSite = {
    ownerId: person.id,
    x: person.x,
    y: person.y,
    items: [...person.inventory, ...(person.equipment ?? [])].map((item) => ({ ...item })),
  };
  person.inventory = [];
  person.equipment = [];
  person.tower = undefined;
  person.towerExit = undefined;
  if (person.lives !== undefined) person.lives = Math.max(0, person.lives - 1);
  if (person.lives !== 0) {
    person.x = person.spawn.x;
    person.y = person.spawn.y;
    person.health = actorMaxHealth(person);
  }
  person.path = [];
  person.action = person.lives === 0 ? 'move' : 'auto';
  person.sheltered = undefined;
  person.study = undefined;
  person.workStatus = undefined;
  return site;
}
