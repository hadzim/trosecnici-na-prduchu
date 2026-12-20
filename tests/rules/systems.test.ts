import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareEconomicDemand } from '../../src/economy';
import { inventoryTotals } from '../../src/inventory';
import { generateWorld, randomFrom, type World } from '../../src/world';
import { advanceSettler, createSettlers, terrainSpeed, type DeathSite } from '../../src/settlers';
import { Settlement } from '../../src/settlement';
import type { Building } from '../../src/definitions';
import { GameSimulation } from '../../src/simulation';
import { GameCalendar, SECONDS_PER_YEAR, days } from '../../src/game-time';
import { MAX_PRACTICE, skillBonus } from '../../src/skills';
import { WildlifeSimulation } from '../../src/wildlife';
import { DISASTER_NAMES, IslandDisasters } from '../../src/island-disasters';
import { prepareLanding } from '../../src/voyage';

function fixture() {
  const world = generateWorld(2406);
  const blocked = new Set(world.objects.map((o) => `${o.x},${o.y}`));
  const people = createSettlers(world, blocked);
  const drops: DeathSite[] = [];
  const settlement = new Settlement(world, people, blocked, drops);
  for (const p of people) p.action = 'move';
  return { world, blocked, people, drops, settlement };
}

function factory() {
  const f = fixture();
  const building: Building = {
    id: 'foundry',
    kind: 'foundry',
    x: 10,
    y: 10,
    progress: 1,
    materials: {},
  };
  f.settlement.buildings.push(building);
  f.settlement.update(0);
  const store = f.settlement.storages.find((s) => s.id === building.id)!;
  return { ...f, building, store };
}

test('completed houses heal living residents proportionally and only while they stay', () => {
  const { people, settlement } = fixture();
  const [unarmored, armored, outside, dead, unfinished] = people;
  const house: Building = { id: 'house', kind: 'house', x: 10, y: 10, progress: 1, materials: {} };
  settlement.buildings.push(house, { ...house, id: 'site', progress: 0.5 });
  unarmored.sheltered = armored.sheltered = dead.sheltered = house.id;
  unfinished.sheltered = 'site';
  unarmored.health = outside.health = unfinished.health = 50;
  armored.health = 150;
  dead.health = 0;
  settlement.update(days(1), false);
  assert.equal(unarmored.health, 75);
  assert.equal(armored.health, 225);
  assert.equal(outside.health, 50);
  assert.equal(unfinished.health, 50);
  assert.equal(dead.health, 0);
  settlement.setAction(unarmored, 'move');
  settlement.update(days(2), false);
  assert.equal(unarmored.health, 75);
  assert.equal(armored.health, 300);
});

function flatWorld(): World {
  const width = 16;
  const tiles = Array.from({ length: width * width }, (_, index) => ({
    x: index % width,
    y: Math.floor(index / width),
    terrain: 'grass' as const,
    variant: 0,
  }));
  return {
    seed: 1,
    tiles,
    objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
    tileAt: (x, y) =>
      x >= 0 && x < width && y >= 0 && y < width ? tiles[y * width + x] : undefined,
  };
}

test('a voyage lands the existing crew on a more mineral-rich mountainous island', () => {
  const { people } = fixture();
  people[0].skills = { build: 900 };
  people[0].lives = 2;
  people[0].sheltered = 'old-house';
  people[0].action = 'auto';
  Object.assign(people[1], { kind: 'donkey-carrier', appearance: 'donkey', action: 'carry' });
  const landing = prepareLanding(2406, people)!;
  assert.equal(landing.world.highlands, true);
  assert.ok(landing.world.tiles.some((tile) => tile.elevation === 3));
  assert.ok(
    landing.world.objects.filter((object) => object.category === 'minerals').length >
      generateWorld(2406).objects.filter((object) => object.category === 'minerals').length,
  );
  assert.deepEqual(
    landing.people.map((person) => person.id),
    people.map((person) => person.id),
  );
  assert.deepEqual(landing.people[0].spawn, { x: landing.people[0].x, y: landing.people[0].y });
  assert.deepEqual(landing.people[0].skills, { build: 900 });
  assert.equal(landing.people[0].lives, 2);
  assert.equal(landing.people[0].sheltered, undefined);
  assert.equal(landing.people[0].action, 'auto');
  assert.equal(landing.people[1].kind, 'donkey-carrier');
});

for (const [kindIndex, kind] of Object.keys(DISASTER_NAMES).entries()) {
  test(`a scheduled ${kind} applies its effect once and persists the next date`, () => {
    const world = flatWorld();
    const blocked = new Set(['1,1']);
    const people = createSettlers(world, blocked).slice(0, 3);
    const drops: DeathSite[] = [];
    const settlement = new Settlement(world, people, blocked, drops);
    const wreck = settlement.storages[0];
    wreck.items = { wood: 30, goldBrick: 10 };
    const house = settlement.place('house', 6, 6)!;
    house.progress = 1;
    const randomState = Array.from({ length: 100 }, (_, seed) => seed).find(
      (seed) => Math.floor(randomFrom(seed)() * 5) === kindIndex,
    )!;
    const disasters = new IslandDisasters(1, 0, { nextAt: 10, randomState });
    disasters.update(9, settlement, people);
    assert.equal(disasters.last, undefined);
    disasters.update(10, settlement, people);
    const report = disasters.snapshot().last!;
    assert.equal(report.kind, kind);
    if (kind === 'ufo') {
      assert.equal(people.length, 2);
      assert.ok(report.abducted);
      assert.ok(people.every((person) => person.name !== report.abducted));
      assert.deepEqual(wreck.items, { wood: 30, goldBrick: 10 });
      assert.deepEqual(settlement.buildings, [house]);
    } else {
      assert.equal(people.length, 3);
      assert.equal(settlement.buildings.length, 0);
      assert.equal(report.buildings, 1);
      assert.equal(report.items, 40 - wreck.items.wood - wreck.items.goldBrick);
      assert.ok(report.items > 0);
      assert.deepEqual(drops, []);
      assert.equal(blocked.has('6,6'), false);
    }
    const saved = disasters.snapshot();
    assert.ok(saved.nextAt > 10);
    const restored = new IslandDisasters(1, 10, saved);
    restored.update(10, settlement, people);
    assert.deepEqual(restored.snapshot(), saved);
  });
}

test('a harbor needs coastal water and a ship leaves only after workers load the required cargo', () => {
  const poorMap = generateWorld(2);
  assert.ok(poorMap.objects.filter((object) => object.kind === 'gold').length >= 5);
  const world = flatWorld();
  for (const tile of world.tiles) {
    if (tile.x === 9) tile.terrain = 'sand';
    if (tile.x === 10) tile.terrain = 'shallows';
    if (tile.x > 10) tile.terrain = 'sea';
  }
  const blocked = new Set(['1,1']);
  const [person] = createSettlers(world, blocked);
  const drops: DeathSite[] = [];
  const settlement = new Settlement(world, [person], blocked, drops);
  assert.equal(settlement.canPlace(5, 5, 'harbor'), false);
  assert.equal(settlement.canPlace(9, 5, 'harbor'), false);
  assert.equal(settlement.canPlace(12, 5, 'harbor'), false);
  assert.equal(settlement.canPlace(10, 5, 'warehouse'), false);
  const harbor = settlement.place('harbor', 10, 5)!;
  assert.equal(settlement.startShip(harbor.id), false);
  Object.assign(person, {
    x: 9,
    y: 6,
    path: [],
    action: 'build',
    inventory: [
      { kind: 'hammer', quantity: 1 },
      { kind: 'stone', quantity: 1 },
    ],
  });
  harbor.materials = { wood: 6, stone: 3 };
  assert.equal(settlement.assign(person, 'supply', harbor.id, harbor), true);
  settlement.update(0, false);
  settlement.update(days(3), false);
  assert.equal(harbor.progress, 1);
  assert.equal(settlement.startShip(harbor.id), true);
  assert.equal(settlement.startShip(harbor.id), false);
  assert.deepEqual(settlement.constructionDemand, { wood: 20, rope: 6, steel: 4 });
  harbor.ship!.materials = { wood: 20, rope: 5, steel: 4 };
  person.inventory.push({ kind: 'rope', quantity: 1 });
  assert.equal(settlement.assign(person, 'supply', harbor.id, harbor), true);
  settlement.update(0, false);
  settlement.update(days(8), false);
  assert.equal(harbor.ship!.progress, 1);
  const supplies = {
    goldBrick: 50,
    berries: 20,
    wood: 10,
    axe: 5,
    bow: 5,
    pickaxe: 5,
    hammer: 5,
    rope: 5,
    stone: 10,
  };
  assert.deepEqual(settlement.constructionDemand, supplies);
  harbor.shipCargo = {
    ...supplies,
    goldBrick: 49,
    berries: 19,
    axe: 3,
    bow: 4,
    pickaxe: 4,
    hammer: 4,
    rope: 4,
    stone: 8,
  };
  assert.equal(settlement.depart(harbor.id), false);
  settlement.storages[0].items = { goldBrick: 1 };
  const warehouse = settlement.place('warehouse', 5, 9)!;
  warehouse.progress = 1;
  const tools = {
    id: warehouse.id,
    x: warehouse.x,
    y: warehouse.y,
    capacity: 100,
    items: { axe: 2, bow: 1, pickaxe: 1, rope: 1, stone: 2 },
  };
  settlement.storages.push(tools);
  const pantry = settlement.place('pantry', 5, 5)!;
  pantry.progress = 1;
  settlement.storages.push({
    id: pantry.id,
    x: pantry.x,
    y: pantry.y,
    pantry: true,
    capacity: 30,
    items: { berries: 1 },
  });
  settlement.setAction(person, 'carry');
  for (let i = 0; i < 1800 && !settlement.canDepart(harbor); i++) {
    settlement.update(0.1, false);
    advanceSettler(person, 0.1, world);
  }
  assert.deepEqual(harbor.shipCargo, supplies);
  assert.deepEqual(tools.items, { axe: 0, bow: 0, pickaxe: 0, rope: 0, stone: 0 });
  const loaded: Record<string, number> = harbor.shipCargo;
  for (const [kind, quantity] of Object.entries(supplies)) {
    loaded[kind]--;
    assert.equal(settlement.canDepart(harbor), false, kind);
    loaded[kind] = quantity;
  }
  assert.equal(settlement.warehouseStock.goldBrick, 0);
  assert.equal(settlement.warehouseStock.berries, 0);
  assert.equal(
    inventoryTotals([person], settlement.storages, drops, [harbor]).goldBrick.storage,
    50,
  );
  assert.equal(settlement.depart(harbor.id), true);
  assert.equal(settlement.depart(harbor.id), false);
  const restored = new Settlement(world, [person], blocked, drops);
  restored.restore(structuredClone(settlement.snapshot()));
  assert.equal(restored.voyageComplete, true);
});

test('workers supply the charcoal kiln and foundry orders produce physical coal and gold bricks', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const [person] = createSettlers(world, blocked);
  const drops: DeathSite[] = [];
  const settlement = new Settlement(world, [person], blocked, drops);
  const kiln = settlement.place('charcoal', 5, 5)!;
  const foundry = settlement.place('foundry', 10, 5)!;
  kiln.progress = foundry.progress = 1;
  settlement.setAction(person, 'move');
  settlement.update(0, false);
  const kilnStore = settlement.storages.find((store) => store.id === kiln.id)!;
  const foundryStore = settlement.storages.find((store) => store.id === foundry.id)!;
  foundryStore.items = { iron: 5, coal: 5 };
  settlement.storages[0].items = { wood: 3, gold: 1 };
  Object.assign(person, { x: 4, y: 5, action: 'carry', inventory: [] });
  assert.deepEqual(settlement.factoryDemand, { wood: 5 });
  assert.equal(settlement.queueProduction(kiln.id, 'coal'), true);
  assert.equal(settlement.queueProduction(foundry.id, 'goldBrick'), true);
  assert.deepEqual(settlement.factoryDemand, { wood: 5, gold: 1 });
  for (
    let i = 0;
    i < 1600 &&
    (!kiln.production?.[0] || kiln.production[0].waiting || foundry.production?.[0]?.waiting);
    i++
  ) {
    settlement.update(0.05, false);
    advanceSettler(person, 0.05, world);
    if (!kiln.production?.length && !foundry.production?.length) break;
  }
  assert.equal(settlement.warehouseStock.wood, 0);
  assert.equal(settlement.warehouseStock.gold, 0);
  assert.equal(kilnStore.items.wood, 0);
  assert.equal(foundryStore.items.gold, 0);
  assert.equal(foundryStore.items.coal, 4);
  settlement.setAction(person, 'move');
  settlement.update(days(1), false);
  assert.ok(
    drops.some((drop) => drop.ownerId === kiln.id && drop.items.some((i) => i.kind === 'coal')),
  );
  assert.ok(
    drops.some(
      (drop) => drop.ownerId === foundry.id && drop.items.some((i) => i.kind === 'goldBrick'),
    ),
  );
});

test('school reserves seats on departure and improves to a four-seat academy through construction', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const people = createSettlers(world, blocked);
  const settlement = new Settlement(world, people, blocked, []);
  const school = settlement.place('school', 5, 5)!;
  const [first, second, third, fourth, fifth, builder] = people;
  for (const person of people)
    Object.assign(person, { x: 4, y: 5, path: [], action: 'move', inventory: [] });
  assert.equal(settlement.sendToSchool(first, school, 'chop'), false);
  school.progress = 1;
  first.x = 2;
  assert.equal(settlement.sendToSchool(first, school, 'chop'), true);
  assert.equal(settlement.sendToSchool(second, school, 'carry'), true);
  assert.equal(settlement.sendToSchool(third, school, 'stone'), false);
  settlement.update(days(1), false);
  assert.equal(first.skills?.chop, undefined);
  advanceSettler(first, days(1), world);
  settlement.update(0, false);
  settlement.update(days(1), false);
  assert.equal(first.skills?.chop, days(4));
  assert.equal(second.skills?.carry, days(4));
  assert.equal(first.skills?.stone, undefined);

  assert.equal(settlement.upgradeBuilding(school.id), true);
  assert.equal(settlement.sendToSchool(third, school, 'stone'), false);
  school.upgrade!.materials = { wood: 8, stone: 6 };
  builder.inventory = [{ kind: 'hammer', quantity: 1 }];
  assert.equal(settlement.assign(builder, 'build', school.id, school), true);
  settlement.update(days(4), false);
  assert.equal(school.upgraded, true);
  const before = first.skills!.chop!;
  settlement.update(days(1), false);
  assert.equal(first.skills?.chop, before + days(8));
  assert.equal(settlement.sendToSchool(third, school, 'stone'), true);
  assert.equal(settlement.sendToSchool(fourth, school, 'build'), true);
  assert.equal(settlement.sendToSchool(fifth, school, 'mine'), false);
  first.skills!.chop = MAX_PRACTICE - 1;
  settlement.update(1, false);
  assert.equal(first.skills?.chop, MAX_PRACTICE);
  assert.equal(first.sheltered, undefined);
  assert.equal(settlement.sendToSchool(fifth, school, 'mine'), true);
  assert.equal(settlement.demolish(school.id), true);
  assert.ok(people.every((person) => !person.sheltered && !person.study));
});

test('market exchanges ordinary stock atomically and leaves one resource at its entrance', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const drops: DeathSite[] = [];
  const settlement = new Settlement(world, [], blocked, drops);
  const market = settlement.place('market', 5, 5)!;
  const storage = settlement.place('warehouse', 9, 9)!;
  const toolshop = settlement.place('toolshop', 9, 5)!;
  storage.progress = toolshop.progress = 1;
  settlement.storages.push({
    id: storage.id,
    x: storage.x,
    y: storage.y,
    capacity: 100,
    items: {},
  });
  settlement.update(0);
  const [wreck, warehouse, factory] = settlement.storages;
  wreck.items = { wood: 6 };
  warehouse.items = { wood: 3 };
  factory.items = { wood: 20 };
  assert.equal(settlement.trade(market.id, 'wood', 'coal'), false);
  market.progress = 1;
  assert.equal(settlement.trade(market.id, 'wood', 'coal'), false);
  assert.equal(settlement.warehouseStock.wood, 9);
  assert.deepEqual(drops, []);
  warehouse.items.wood++;
  assert.equal(settlement.trade(market.id, 'wood', 'wood'), false);
  const exit = settlement.tradeExit(market)!;
  assert.equal(settlement.trade(market.id, 'wood', 'coal'), true);
  assert.equal(settlement.warehouseStock.wood, 0);
  assert.equal(factory.items.wood, 20);
  assert.deepEqual(drops, [
    { ...exit, ownerId: market.id, items: [{ kind: 'coal', quantity: 1 }] },
  ]);
});

test('a pantry reserve can trigger automatic gathering when the wreck is full', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1', '8,6']);
  const [person] = createSettlers(world, blocked);
  const settlement = new Settlement(world, [person], blocked, []);
  const pantry = settlement.place('pantry', 5, 6)!;
  pantry.progress = 1;
  settlement.storages.push({
    id: pantry.id,
    x: pantry.x,
    y: pantry.y,
    capacity: 30,
    items: {},
    size: 2,
    pantry: true,
  });
  Object.assign(person, { x: 7, y: 6, action: 'auto', inventory: [] });
  world.objects.push({
    id: 'bush',
    kind: 'berries',
    category: 'berries',
    x: 8,
    y: 6,
    variant: 0,
    berries: 5,
  });
  settlement.storages[0].items = { stone: 10 };
  settlement.setReserveTarget('wood', 0);
  settlement.setReserveTarget('stone', 0);
  settlement.setReserveTarget('berries', 2);
  for (let i = 0; i < 300; i++) {
    advanceSettler(person, 0.1);
    settlement.update(0.1, false);
  }
  assert.equal(settlement.warehouseStock.berries, 2);
  assert.deepEqual(settlement.reserveDemand, {});
  const restored = new Settlement(world, [], blocked, []);
  restored.restore(structuredClone(settlement.snapshot()));
  assert.deepEqual(restored.reserveTargets, { wood: 0, stone: 0, berries: 2 });
  assert.deepEqual(restored.reserveDemand, {});
});

test('work experience advances only the practiced skill and speeds up the next task', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1', '5,4']);
  const [person] = createSettlers(world, blocked);
  const drops: DeathSite[] = [];
  const settlement = new Settlement(world, [person], blocked, drops);
  Object.assign(person, {
    x: 4,
    y: 4,
    action: 'chop',
    inventory: [{ kind: 'axe', quantity: 1 }],
    skills: { chop: SECONDS_PER_YEAR - days(1) },
  });
  const tree = { id: 'pine', kind: 'pine', category: 'trees', x: 5, y: 4, variant: 0 } as const;
  world.objects.push({ ...tree });
  settlement.update(days(1), false);
  assert.equal(person.skills?.chop, SECONDS_PER_YEAR);
  assert.equal(skillBonus(person, 'chop'), 20);
  assert.equal(drops[0].items[0].quantity, 5);

  const secondTree = { ...tree, id: 'second-pine' };
  world.objects.push(secondTree);
  blocked.add('5,4');
  settlement.setAction(person, 'chop');
  assert.equal(settlement.target(person, secondTree), true);
  settlement.update(days(1) / 1.2, false);
  assert.equal(world.objects.includes(secondTree), false);
  assert.equal(person.skills?.chop, SECONDS_PER_YEAR + days(1) / 1.2);
  assert.equal(skillBonus(person, 'build'), 0);

  settlement.setAction(person, 'move');
  settlement.update(days(20), false);
  assert.equal(person.skills?.chop, SECONDS_PER_YEAR + days(1) / 1.2);
});

test('year boundaries bring one new person with the games configured lives', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const people = createSettlers(world, blocked);
  const settlement = new Settlement(world, people, blocked, []);
  const wildlife = new WildlifeSimulation(world, people, blocked);
  const calendar = new GameCalendar();
  const sim = new GameSimulation(world, people, settlement, wildlife, calendar, { lives: 3 });
  calendar.elapsed = SECONDS_PER_YEAR - 0.5;
  sim.advanceSettlement(0.25, true);
  assert.equal(people.length, 10);
  const arrivals: string[] = [];
  sim.advanceSettlement(0.25, true, undefined, (person) => arrivals.push(person.id));
  const newcomer = people.at(-1)!;
  assert.deepEqual(arrivals, ['arrival-1']);
  assert.equal(newcomer.lives, 3);
  assert.equal(newcomer.health, 100);
  assert.equal(blocked.has(`${newcomer.x},${newcomer.y}`), false);
  assert.equal(
    people
      .slice(0, -1)
      .some(
        (person) =>
          person.name === newcomer.name || (person.x === newcomer.x && person.y === newcomer.y),
      ),
    false,
  );
  const restored = new GameSimulation(world, people, settlement, wildlife, calendar, {
    lives: 3,
    lastArrivalYear: sim.lastArrivalYear,
  });
  restored.advanceSettlement(5, true);
  assert.equal(people.length, 11);
  calendar.elapsed = 2 * SECONDS_PER_YEAR - 0.5;
  restored.advanceSettlement(0.5, true);
  assert.equal(people.length, 12);
  assert.equal(people.at(-1)?.id, 'arrival-2');
});

test('idle automatic settlers rest in a house and leave it when supplies are needed', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const people = createSettlers(world, blocked).slice(0, 3);
  const [worker, neighbor, waiting] = people;
  for (const person of people) Object.assign(person, { x: 4, y: 5, inventory: [], action: 'auto' });
  const settlement = new Settlement(world, people, blocked, []);
  Object.assign(settlement.storages[0], { capacity: 100, items: { wood: 20, stone: 20 } });
  const house = settlement.place('house', 5, 5)!;
  house.progress = 1;
  worker.health = 50;

  settlement.update(0, false);
  assert.equal(worker.sheltered, house.id);
  assert.equal(neighbor.sheltered, house.id);
  assert.equal(waiting.sheltered, undefined);
  assert.equal(worker.action, 'auto');
  settlement.update(days(1), false);
  assert.equal(worker.health, 75);
  assert.equal(worker.sheltered, house.id);
  assert.equal(settlement.jobs.has(worker.id), false);

  const site = settlement.place('house', 9, 5)!;
  site.materials.wood = 2;
  settlement.update(1, false);
  assert.equal(worker.sheltered, undefined);
  assert.equal(worker.action, 'auto');
  assert.equal(settlement.jobs.get(worker.id)?.goal, site.id);
  assert.equal(neighbor.sheltered, house.id);
  assert.equal(waiting.sheltered, house.id);
});

test('automatic settlers reserve house places and can take work on their way to rest', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const people = createSettlers(world, blocked).slice(0, 3);
  for (const person of people) Object.assign(person, { x: 2, y: 5, inventory: [], action: 'auto' });
  const settlement = new Settlement(world, people, blocked, []);
  Object.assign(settlement.storages[0], { capacity: 100, items: { wood: 20, stone: 20 } });
  const nearest = settlement.place('house', 5, 5)!;
  const further = settlement.place('house', 9, 5)!;
  nearest.progress = further.progress = 1;

  settlement.update(0, false);
  assert.deepEqual(
    people.map((p) => settlement.jobs.get(p.id)?.target),
    [nearest.id, nearest.id, further.id],
  );
  assert.ok(people.every((person) => person.path.length > 0 && !person.sheltered));
  const site = settlement.place('house', 9, 8)!;
  site.materials.wood = 2;
  settlement.update(1, false);
  assert.equal(settlement.jobs.get(people[0].id)?.goal, site.id);
  assert.equal(settlement.jobs.get(people[1].id)?.target, nearest.id);
  assert.equal(people[0].action, 'auto');
});

test('unreachable deliveries leave automatic settlers free to rest and reachable work calls them out', () => {
  const world = flatWorld();
  for (const tile of world.tiles) if (tile.x === 8) tile.terrain = 'sea';
  const blocked = new Set(['1,1']);
  const [person] = createSettlers(world, blocked);
  const settlement = new Settlement(world, [person], blocked, []);
  Object.assign(person, { x: 2.5, y: 5, path: [], inventory: [], action: 'auto' });
  settlement.setReserveTarget('wood', 0);
  settlement.setReserveTarget('stone', 0);
  settlement.storages[0].items = { wood: 2 };
  const house = settlement.place('house', 5, 5)!;
  house.progress = 1;
  const remoteSite = settlement.place('house', 10, 5)!;
  remoteSite.materials.stone = 1;

  settlement.update(0, false);
  assert.equal(settlement.jobs.get(person.id)?.target, house.id);
  advanceSettler(person, 5, world);
  settlement.update(1, false);
  assert.equal(person.sheltered, house.id);
  assert.equal(person.action, 'auto');
  assert.equal(settlement.warehouseStock.wood, 2);

  const reachableSite = settlement.place('house', 5, 9)!;
  reachableSite.materials.stone = 1;
  settlement.update(1, false);
  assert.equal(person.sheltered, undefined);
  assert.equal(person.action, 'auto');
  assert.equal(settlement.jobs.get(person.id)?.goal, reachableSite.id);
});

test('loose reserves only keep automatic settlers outside when they can reach storage', () => {
  const world = flatWorld();
  for (const tile of world.tiles) if (tile.x === 8) tile.terrain = 'sea';
  const blocked = new Set(['1,1']);
  const [person] = createSettlers(world, blocked);
  const settlement = new Settlement(world, [person], blocked, [
    { ownerId: 'logs', x: 3, y: 5, items: [{ kind: 'wood', quantity: 1 }] },
    { ownerId: 'berries', x: 3, y: 6, items: [{ kind: 'berries', quantity: 1 }] },
  ]);
  Object.assign(person, { x: 4, y: 5, path: [], inventory: [], action: 'auto' });
  settlement.setReserveTarget('wood', 1);
  settlement.setReserveTarget('stone', 0);
  const wreck = settlement.storages[0];
  wreck.items = { stone: wreck.capacity };
  settlement.storages.push({ id: 'remote-store', x: 11, y: 7, capacity: 100, items: {} });
  settlement.storages.push({
    id: 'remote-pantry',
    x: 11,
    y: 4,
    capacity: 30,
    items: {},
    pantry: true,
  });
  const house = settlement.place('house', 5, 5)!;
  house.progress = 1;
  settlement.update(0, false);
  assert.equal(person.sheltered, house.id);
  assert.equal(person.action, 'auto');

  wreck.items = {};
  settlement.update(1, false);
  assert.equal(person.sheltered, undefined);
  assert.deepEqual(person.inventory, [{ kind: 'wood', quantity: 1 }]);
  for (let i = 0; i < 250 && !person.sheltered; i++) {
    advanceSettler(person, 0.1, world);
    settlement.update(0.1, false);
  }
  assert.equal(wreck.items.wood, 1);
  assert.equal(person.action, 'auto');
  assert.equal(person.sheltered, house.id);
});

test('a workshop does not send an automatic worker back for reserved corral wood', () => {
  const world = flatWorld();
  world.objects.push({ id: 'pine', kind: 'pine', category: 'trees', x: 5, y: 4, variant: 0 });
  const blocked = new Set(['1,1', '5,4']);
  const [person] = createSettlers(world, blocked);
  Object.assign(person, {
    x: 2,
    y: 1,
    path: [],
    inventory: [{ kind: 'axe', quantity: 1 }],
    action: 'auto',
  });
  const settlement = new Settlement(world, [person], blocked, []);
  const wreck = settlement.storages[0];
  wreck.items = { wood: 3 };
  settlement.setReserveTarget('wood', 0);
  settlement.setReserveTarget('stone', 0);
  const stable = settlement.place('stable', 9, 9)!;
  const kiln = settlement.place('charcoal', 9, 3)!;
  stable.progress = kiln.progress = 1;

  settlement.update(0, false);
  assert.equal(wreck.items.wood, 3);
  assert.equal(settlement.jobs.get(person.id)?.target, 'pine');
  const inputs = settlement.storages.find((store) => store.id === kiln.id)!;
  for (let tick = 0; tick < 1600 && inputs.items.wood !== 5; tick++) {
    advanceSettler(person, 0.1, world);
    settlement.update(0.1, false);
    assert.equal(wreck.items.wood, 3);
  }
  assert.equal(inputs.items.wood, 5);
});

test('workers take only surplus wood for a workshop even if they arrive together', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const people = createSettlers(world, blocked).slice(0, 2);
  for (const person of people)
    Object.assign(person, { x: 4, y: 1, path: [], inventory: [], action: 'carry' });
  const settlement = new Settlement(world, people, blocked, []);
  const wreck = settlement.storages[0];
  wreck.items = { wood: 4 };
  const stable = settlement.place('stable', 9, 9)!;
  const kiln = settlement.place('charcoal', 9, 3)!;
  stable.progress = kiln.progress = 1;

  settlement.update(0, false);
  assert.equal(settlement.jobs.get(people[0].id)?.goal, kiln.id);
  const inputs = settlement.storages.find((store) => store.id === kiln.id)!;
  for (let tick = 0; tick < 300; tick++) {
    for (const person of people) advanceSettler(person, 0.1, world);
    settlement.update(0.1, false);
    assert.ok(wreck.items.wood >= 3);
  }
  assert.equal(wreck.items.wood, 3);
  assert.equal(inputs.items.wood, 1);
  assert.ok(people.every((person) => !settlement.jobs.has(person.id)));
});

test('automatic workers fill a custom wood target despite inaccessible logs', () => {
  const world = flatWorld();
  for (const tile of world.tiles) if (tile.x === 8) tile.terrain = 'sea';
  world.objects.push({ id: 'pine', kind: 'pine', category: 'trees', x: 5, y: 5, variant: 0 });
  const blocked = new Set(['1,1', '5,5']);
  const [person] = createSettlers(world, blocked);
  Object.assign(person, {
    x: 3,
    y: 3,
    path: [],
    inventory: [{ kind: 'axe', quantity: 1 }],
    action: 'auto',
  });
  const drops: DeathSite[] = [
    { ownerId: 'inaccessible-logs', x: 10, y: 3, items: [{ kind: 'wood', quantity: 30 }] },
    { ownerId: 'nearby-logs', x: 4, y: 3, items: [{ kind: 'wood', quantity: 1 }] },
  ];
  const settlement = new Settlement(world, [person], blocked, drops);
  settlement.storages[0].items = { wood: 2 };
  settlement.setReserveTarget('wood', 7);
  settlement.setReserveTarget('stone', 0);

  settlement.update(0, false);
  assert.deepEqual(person.inventory, [
    { kind: 'axe', quantity: 1 },
    { kind: 'wood', quantity: 1 },
  ]);
  for (let tick = 0; tick < 1000 && settlement.reserveDemand.wood; tick++) {
    advanceSettler(person, 0.1, world);
    settlement.update(0.1, false);
  }
  assert.equal(settlement.warehouseStock.wood, 7);
  assert.equal(settlement.reserveDemand.wood, undefined);
  assert.equal(drops[0].items[0].quantity, 30);
  assert.equal(drops[1].items.length, 0);
  assert.equal(drops.find((drop) => drop.ownerId === 'pine')?.items[0]?.quantity, 1);
});

for (const source of ['storage', 'ground'] as const) {
  test(`workers reserve the last axe from ${source} and leave another task available`, () => {
    const world = flatWorld();
    const blocked = new Set(['1,1', '8,5', '7,9']);
    world.objects.push(
      { id: 'tree', kind: 'pine', category: 'trees', x: 8, y: 5, variant: 0 },
      { id: 'rock', kind: 'stone', category: 'rocks', x: 7, y: 9, variant: 0 },
    );
    const people = createSettlers(world, blocked).slice(0, 2);
    for (const person of people)
      Object.assign(person, { x: 5, y: 5, inventory: [], action: 'auto' });
    const drops: DeathSite[] =
      source === 'ground'
        ? [{ x: 2, y: 3, ownerId: 'old-tools', items: [{ kind: 'axe', quantity: 1 }] }]
        : [];
    const settlement = new Settlement(world, people, blocked, drops);
    const store = settlement.storages[0];
    store.items = { axe: source === 'storage' ? 1 : 0, pickaxe: 1 };

    settlement.update(0, false);
    assert.equal(settlement.jobs.get(people[0].id)?.tool, 'axe');
    assert.equal(settlement.jobs.get(people[0].id)?.source, source);
    assert.equal(settlement.jobs.get(people[1].id)?.tool, 'pickaxe');
    for (let tick = 0; tick < 150; tick++) {
      for (const person of people) advanceSettler(person, 0.1, world);
      settlement.update(0.1, false);
      if (people.every((person) => settlement.jobs.get(person.id)?.kind === 'resource')) break;
    }
    assert.deepEqual(
      people.map((person) => person.inventory[0]?.kind),
      ['axe', 'pickaxe'],
    );
    assert.deepEqual(
      people.map((person) => settlement.jobs.get(person.id)?.target),
      ['tree', 'rock'],
    );
  });
}

test('a carrier leaves loose tools alone until there is room in a reachable warehouse', () => {
  const world = flatWorld();
  for (const tile of world.tiles) if (tile.x === 8) tile.terrain = 'sea';
  const blocked = new Set(['1,1']);
  const [person] = createSettlers(world, blocked);
  Object.assign(person, { x: 2, y: 1, inventory: [], action: 'carry' });
  const drops: DeathSite[] = [
    { ownerId: 'loose-axe', x: 2, y: 1, items: [{ kind: 'axe', quantity: 1 }] },
  ];
  const settlement = new Settlement(world, [person], blocked, drops);
  const wreck = settlement.storages[0];
  wreck.items = { stone: wreck.capacity };
  settlement.storages.push({ id: 'remote-store', x: 11, y: 7, capacity: 100, items: {} });

  for (let tick = 0; tick < 10; tick++) settlement.update(1, false);
  assert.deepEqual(person.inventory, []);
  assert.equal(drops.length, 1);
  assert.equal(drops[0].items[0]?.quantity, 1);

  wreck.items.stone--;
  for (let tick = 0; tick < 10; tick++) settlement.update(1, false);
  assert.equal(wreck.items.axe, 1);
  assert.deepEqual(person.inventory, []);
});

test('upgrading a house needs deliveries and hammer work before it doubles occupancy', () => {
  const { world, people, blocked, settlement, drops } = fixture();
  const tile = world.tiles.find((t) => {
    const door = world.tileAt(t.x - 1, t.y);
    return (
      door?.terrain === 'grass' &&
      !blocked.has(`${door.x},${door.y}`) &&
      settlement.canPlace(t.x, t.y, 'house')
    );
  })!;
  const house = settlement.place('house', tile.x, tile.y)!;
  const [wreck] = settlement.storages;
  wreck.items = { wood: 1, stone: 2 };
  settlement.storages.push(
    { id: 'warehouse', x: 0, y: 0, capacity: 100, items: { wood: 2 } },
    { id: 'factory', x: 0, y: 0, capacity: 10, factory: 'toolshop', items: { wood: 5 } },
  );
  assert.equal(settlement.upgradeBuilding(house.id), false);
  house.progress = 1;
  assert.equal(settlement.upgradeBuilding(house.id), true);
  assert.deepEqual(wreck.items, { wood: 1, stone: 2 });
  assert.deepEqual(settlement.constructionDemand, { wood: 4, stone: 2 });
  for (const person of people.slice(0, 5)) Object.assign(person, { x: tile.x - 1, y: tile.y });
  assert.equal(settlement.enter(people[0], house), true);
  assert.equal(settlement.enter(people[1], house), true);
  assert.equal(settlement.enter(people[2], house), false);
  assert.equal(settlement.upgradeBuilding(house.id), false);
  const builder = people[4];
  for (const kind of ['wood', 'wood', 'stone']) {
    builder.inventory = [{ kind, quantity: 2 }];
    assert.equal(settlement.assign(builder, 'supply', house.id, house), true);
    settlement.update(0, false);
  }
  assert.deepEqual(house.upgrade?.materials, { wood: 4, stone: 2 });
  assert.deepEqual(settlement.constructionDemand, {});
  assert.equal(settlement.enter(people[2], house), false);
  builder.inventory = [{ kind: 'hammer', quantity: 1 }];
  settlement.setAction(builder, 'build');
  settlement.targetBuilding(builder, house);
  settlement.update(days(1), false);
  assert.equal(house.upgrade?.progress, 1 / 3);
  assert.equal(settlement.enter(people[2], house), false);
  settlement.update(days(2), false);
  assert.equal(house.upgraded, true);
  assert.equal(settlement.enter(people[2], house), true);
  assert.equal(settlement.enter(people[3], house), true);
  assert.equal(settlement.enter(people[4], house), false);
  settlement.update(0, false);
  assert.equal(people.filter((person) => person.sheltered === house.id).length, 4);
  assert.equal(settlement.demolish(house.id), true);
  assert.deepEqual(drops.find((drop) => drop.ownerId === house.id)?.items, [
    { kind: 'wood', quantity: 3 },
    { kind: 'stone', quantity: 1 },
  ]);
});

test('a settler fetches a spade, digs from the next tile and can later fill the water', () => {
  const { world, blocked, people, settlement, drops } = fixture();
  const person = people[0];
  const tile = world.tiles.find(
    (tile) =>
      tile.terrain === 'grass' &&
      !blocked.has(`${tile.x},${tile.y}`) &&
      world.tileAt(tile.x - 1, tile.y)?.terrain === 'grass' &&
      !blocked.has(`${tile.x - 1},${tile.y}`),
  )!;
  Object.assign(person, { x: tile.x - 1, y: tile.y, inventory: [] });
  Object.assign(settlement.storages[0], { x: person.x, y: person.y, items: { spade: 1 } });
  drops.push({ x: tile.x, y: tile.y, ownerId: person.id, items: [{ kind: 'wood', quantity: 1 }] });
  assert.equal(settlement.targetTerrain(person, tile), false);
  drops.pop();
  assert.equal(settlement.targetTerrain(person, tile), true);
  assert.equal(settlement.jobs.get(person.id)?.kind, 'tool');
  settlement.update(0, false);
  assert.deepEqual(person.inventory, [{ kind: 'spade', quantity: 1 }]);
  settlement.update(days(0.5), false);
  assert.equal(tile.terrain, 'grass');
  assert.equal(settlement.jobs.get(person.id)?.progress, 0.5);
  settlement.update(days(0.5), false);
  assert.equal(tile.terrain, 'shallows');
  assert.equal(person.x, tile.x - 1);
  assert.equal(terrainSpeed(world, tile), 0.5);
  assert.equal(settlement.canPlace(tile.x, tile.y, 'tower'), false);

  const restored = fixture();
  restored.settlement.restore(structuredClone(settlement.snapshot()));
  assert.equal(restored.world.tileAt(tile.x, tile.y)?.terrain, 'shallows');
  assert.equal(settlement.targetTerrain(person, tile), true);
  settlement.update(days(1), false);
  assert.equal(tile.terrain, 'grass');
  assert.equal(settlement.canPlace(tile.x, tile.y, 'tower'), true);
  assert.equal(settlement.storages[0].items.spade, 0);
});

test('construction outranks a much larger factory or reserve request', () => {
  assert.ok(compareEconomicDemand('wood', 'coal', { wood: 1 }, { coal: 50 }, { coal: 100 }) < 0);
  assert.ok(compareEconomicDemand('coal', 'stone', {}, { coal: 1 }, { stone: 20 }) < 0);
  assert.ok(compareEconomicDemand('wood', 'stone', { wood: 2, stone: 2 }, {}) < 0);
});

test('a pantry accepts only food, takes harvested berries and can be upgraded without losing stock', () => {
  const { world, people, blocked, settlement, drops } = fixture();
  const tile = world.tiles.find((tile) => {
    const door = world.tileAt(tile.x - 1, tile.y);
    return (
      door?.terrain === 'grass' &&
      !blocked.has(`${door.x},${door.y}`) &&
      settlement.canPlace(tile.x, tile.y, 'pantry')
    );
  })!;
  const pantry = settlement.place('pantry', tile.x, tile.y)!;
  const person = people[0];
  const position = { x: tile.x - 1, y: tile.y };
  Object.assign(person, position, { inventory: [{ kind: 'hammer', quantity: 1 }] });
  pantry.materials = { wood: 3, stone: 2 };
  assert.equal(settlement.assign(person, 'build', pantry.id, pantry), true);
  settlement.update(days(3), false);
  const store = settlement.storages.find((s) => s.id === pantry.id)!;
  assert.equal(store.capacity, 30);
  assert.equal(store.pantry, true);
  person.inventory = [
    { kind: 'wood', quantity: 1 },
    { kind: 'meat', quantity: 1 },
  ];
  assert.equal(settlement.assign(person, 'deposit', pantry.id, pantry), true);
  settlement.update(0, false);
  assert.deepEqual(store.items, { meat: 1 });
  assert.deepEqual(person.inventory, [{ kind: 'wood', quantity: 1 }]);

  const bush = {
    ...position,
    id: 'berry-bush',
    kind: 'berries',
    category: 'berries',
    variant: 0,
    berries: 2,
  } as const;
  const berryBush = { ...bush, berries: 2 };
  world.objects.push(berryBush);
  person.inventory = [];
  settlement.setAction(person, 'gather');
  assert.equal(settlement.target(person, berryBush), true);
  settlement.update(days(0.25), false);
  assert.equal(berryBush.berries, 0);
  settlement.update(0, false);
  assert.deepEqual(store.items, { meat: 1, berries: 2 });
  assert.equal(world.objects.includes(berryBush), true);

  assert.equal(settlement.upgradeBuilding(pantry.id), true);
  for (const [kind, quantity] of [
    ['wood', 2],
    ['wood', 2],
    ['stone', 2],
    ['stone', 1],
  ] as const) {
    settlement.setAction(person, 'move');
    person.inventory = [{ kind, quantity }];
    assert.equal(settlement.assign(person, 'supply', pantry.id, pantry), true);
    settlement.update(0, false);
  }
  assert.equal(store.capacity, 30);
  person.inventory = [{ kind: 'hammer', quantity: 1 }];
  assert.equal(settlement.assign(person, 'build', pantry.id, pantry), true);
  settlement.update(days(3), false);
  assert.equal(store.capacity, 60);
  assert.deepEqual(store.items, { meat: 1, berries: 2 });
  assert.equal(settlement.demolish(pantry.id), true);
  assert.deepEqual(drops.find((drop) => drop.ownerId === `${pantry.id}-storage`)?.items, [
    { kind: 'meat', quantity: 1 },
    { kind: 'berries', quantity: 2 },
  ]);
});

test('waiting orders consume nothing, start after supply and leave product at entrance', () => {
  const f = factory();
  assert.equal(f.settlement.queueProduction('foundry', 'steel'), true);
  assert.equal(f.building.production![0].waiting, true);
  f.settlement.update(days(2));
  assert.equal(f.drops.length, 0);
  f.store.items = { iron: 1, coal: 1 };
  f.settlement.update(days(1));
  assert.deepEqual(f.store.items, { iron: 0, coal: 0 });
  assert.deepEqual(f.drops.at(-1), {
    ownerId: 'foundry',
    x: 11,
    y: 13,
    items: [{ kind: 'steel', quantity: 1 }],
  });
  assert.equal(f.building.production!.length, 0);
});

for (const action of ['auto', 'carry'] as const) {
  test(`${action} collects a finished tool as soon as the warehouse has space`, () => {
    const world = flatWorld();
    const [person] = createSettlers(world, new Set(['1,1']));
    Object.assign(person, { x: 6, y: 8, inventory: [], action });
    const drops: DeathSite[] = [];
    const settlement = new Settlement(world, [person], new Set(['1,1']), drops);
    const shop = settlement.place('toolshop', 5, 5)!;
    shop.progress = 1;
    settlement.update(0, false);
    const store = settlement.storages.find((s) => !s.factory)!;
    store.items = { stone: store.capacity };
    const inputs = settlement.storages.find((s) => s.id === shop.id)!;
    inputs.items = { wood: 1, steel: 1 };
    assert.equal(settlement.queueProduction(shop.id, 'hammer'), true);
    settlement.update(days(1), false);
    assert.deepEqual(drops[0].items, [{ kind: 'hammer', quantity: 1 }]);
    settlement.update(2, false);
    assert.equal(settlement.jobs.has(person.id), false);

    store.items.stone--;
    for (let tick = 0; tick < 120 && !store.items.hammer; tick++) {
      settlement.update(0.25, false);
      advanceSettler(person, 0.25, world);
    }
    assert.equal(store.items.hammer, 1);
    assert.deepEqual(
      drops.flatMap((drop) => drop.items),
      [],
    );
    assert.deepEqual(person.inventory, []);
  });
}

test('cancelling waiting orders never refunds unconsumed ingredients', () => {
  const f = factory();
  f.settlement.queueProduction('foundry', 'steel');
  assert.equal(f.settlement.cancelProduction('foundry', 'steel'), true);
  assert.deepEqual(f.store.items, {});
  assert.equal(f.drops.length, 0);
  assert.equal(f.settlement.cancelProduction('foundry', 'steel'), false);
});

test('finished gold bricks reach an ordinary warehouse without a reserve target', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const [person] = createSettlers(world, blocked);
  const drops: DeathSite[] = [];
  const settlement = new Settlement(world, [person], blocked, drops);
  const foundry = settlement.place('foundry', 5, 5)!;
  const warehouse = settlement.place('warehouse', 9, 5)!;
  foundry.progress = warehouse.progress = 1;
  Object.assign(person, { x: 6, y: 8, path: [], inventory: [], action: 'auto' });

  const wreck = settlement.storages[0];
  wreck.items = { stone: wreck.capacity };
  const store = {
    id: warehouse.id,
    x: warehouse.x,
    y: warehouse.y,
    capacity: 100,
    items: { stone: 100 },
  };
  settlement.storages.push(store);
  settlement.update(0, false);
  const inputs = settlement.storages.find((s) => s.id === foundry.id)!;
  inputs.items = { gold: 1, coal: 1 };
  assert.equal(settlement.queueProduction(foundry.id, 'goldBrick'), true);
  settlement.update(days(1), false);
  assert.deepEqual(drops[0].items, [{ kind: 'goldBrick', quantity: 1 }]);
  assert.equal(settlement.warehouseStock.goldBrick, undefined);
  assert.equal(settlement.jobs.has(person.id), false);

  store.items.stone--;
  for (let tick = 0; tick < 120 && !settlement.warehouseStock.goldBrick; tick++) {
    settlement.update(0.25, false);
    advanceSettler(person, 0.25, world);
  }
  const persistedStore = settlement.snapshot().storages.find((s) => s.id === warehouse.id)!;
  assert.equal(persistedStore.items.goldBrick, 1);
  assert.equal(settlement.warehouseStock.goldBrick, 1);
  assert.equal(wreck.items.goldBrick, undefined);
  assert.deepEqual(drops[0].items, []);
});

test('cancelling prepaid orders refunds overflow physically without loss', () => {
  const f = factory();
  f.store.items = { iron: 1, coal: 1 };
  f.settlement.queueProduction('foundry', 'steel');
  f.store.items = { iron: 5, coal: 5 };
  f.settlement.cancelProduction('foundry', 'steel');
  const totals = inventoryTotals([], [f.store], f.drops, []);
  assert.equal(totals.iron.total, 6);
  assert.equal(totals.coal.total, 6);
  assert.equal(f.store.items.iron, 5);
});

test('equipping and removing armor preserves health ratio and physical item count', () => {
  const f = fixture(),
    p = f.people[0];
  p.inventory = [{ kind: 'armor', quantity: 1 }];
  p.equipment = [];
  p.health = 50;
  assert.equal(f.settlement.equip(p, 'armor'), true);
  assert.equal(p.health, 150);
  assert.equal(f.settlement.unequip(p, 'armor'), true);
  assert.equal(p.health, 50);
  assert.equal(inventoryTotals([p], [], f.drops, []).armor.total, 1);
});

test('simulation advances calendar and people without a renderer or DOM', () => {
  const f = fixture(),
    calendar = new GameCalendar();
  const wildlife = new WildlifeSimulation(f.world, f.people, f.blocked);
  const sim = new GameSimulation(f.world, f.people, f.settlement, wildlife, calendar);
  assert.equal(typeof sim.advanceSettlement(0, true), 'string');
  const p = f.people[0],
    x = p.x,
    y = p.y;
  p.path = [{ x: x + 1, y }];
  sim.advancePerson(p, 0.1);
  assert.ok(p.x > x);
});

test('a bow hunter follows a moving predator into range and stops when the bow is lost', () => {
  const { world, people, blocked, settlement } = fixture();
  const person = people[0],
    predator = world.objects.find((object) => object.category === 'predators')!,
    herbivore = world.objects.find((object) => object.category === 'animals')!;
  const wildlife = new WildlifeSimulation(world, people, blocked);
  const sim = new GameSimulation(world, people, settlement, wildlife, new GameCalendar());
  blocked.clear();
  const start = world.tiles.find((tile) =>
    Array.from({ length: 10 }, (_, i) => world.tileAt(tile.x + i, tile.y)).every(
      (next) => next?.terrain === 'grass',
    ),
  )!;
  Object.assign(person, { x: start.x, y: start.y, inventory: [] });
  Object.assign(predator, { x: start.x + 7, y: start.y });
  const health = predator.health;
  assert.equal(settlement.hunt(person, predator), false);
  person.inventory = [{ kind: 'bow', quantity: 1 }];
  herbivore.ledBy = people[1].id;
  assert.equal(settlement.hunt(person, herbivore), false);
  assert.equal(settlement.hunt(person, predator), true);
  sim.advanceSettlement(1, true);
  assert.equal(predator.health, health);
  const oldDestination = person.path.at(-1)!;
  assert.ok(oldDestination.x > start.x);
  predator.x += 2;
  sim.advanceSettlement(1, true);
  assert.ok(person.path.at(-1)!.x > oldDestination.x);
  for (let tick = 0; tick < 200 && predator.health === health; tick++) {
    sim.advanceSettlement(0.05, true);
    sim.advancePerson(person, 0.05);
  }
  assert.equal(predator.health, health! - 30);
  assert.ok(Math.hypot(person.x - predator.x, person.y - predator.y) <= 5);
  person.inventory = [];
  sim.advanceSettlement(1, true);
  assert.equal(settlement.jobs.has(person.id), false);
  assert.equal(predator.health, health! - 30);
});

test('hostile herbivores attack a guarded tower and stop attacking when the mode is off', () => {
  const world = flatWorld();
  const [guard] = createSettlers(world, new Set(['1,1']));
  Object.assign(guard, { x: 5, y: 5, tower: 'tower', health: 100 });
  world.objects.push({ id: 'hare', kind: 'hare', category: 'animals', x: 5, y: 6, variant: 0 });
  const wildlife = new WildlifeSimulation(world, [guard], new Set(['5,5']), () => [
    { id: 'tower', x: 5, y: 5, radius: 12 },
  ]);
  wildlife.agents[0].think = 10;
  wildlife.update(1);
  assert.equal(guard.health, 100);
  wildlife.setHostileAnimals(true);
  assert.ok(wildlife.update(1).some((event) => event.type === 'hit' && event.hunter.id === 'hare'));
  const health = guard.health;
  assert.ok(health > 0 && health < 100);
  wildlife.setHostileAnimals(false);
  wildlife.update(5);
  assert.equal(guard.health, health);
});

test('automatic hunters take on wild animals and livestock without spending their equipment', () => {
  const world = flatWorld();
  const blocked = new Set(['1,1']);
  const people = createSettlers(world, blocked).slice(0, 3);
  const [hunter, second, carrier] = people;
  for (const person of people)
    Object.assign(person, {
      x: 4,
      y: 5,
      action: 'auto',
      inventory: [{ kind: 'wood', quantity: 2 }],
    });
  Object.assign(carrier, { kind: 'donkey-carrier', appearance: 'donkey' });
  const drops: DeathSite[] = [];
  const settlement = new Settlement(world, people, blocked, drops);
  const stable = settlement.place('stable', 8, 8)!;
  stable.progress = 1;
  stable.animals = [{ id: 'sheep', kind: 'sheep', sex: 'female', health: 25, age: 99 }];
  settlement.corralSimulation(stable).sync();
  for (const [id, kind, category, x] of [
    ['hare', 'hare', 'animals', 5],
    ['wolf', 'wolf', 'predators', 6],
  ] as const)
    world.objects.push({ id, kind, category, x, y: 5, variant: 0, health: 25 });
  settlement.setAutoHunt(true);
  settlement.update(0, false);
  assert.equal(settlement.jobs.get(hunter.id)?.kind, 'hunt');
  assert.notEqual(settlement.jobs.get(hunter.id)?.target, settlement.jobs.get(second.id)?.target);
  assert.notEqual(settlement.jobs.get(carrier.id)?.kind, 'hunt');
  for (
    let tick = 0;
    tick < 260 && drops.filter((drop) => drop.items.some((i) => i.kind === 'meat')).length < 3;
    tick++
  ) {
    for (const person of [hunter, second]) advanceSettler(person, 0.1, world);
    settlement.update(0.1, false);
  }
  assert.deepEqual(
    drops
      .filter((drop) => drop.items.some((i) => i.kind === 'meat'))
      .map((drop) => drop.ownerId)
      .sort(),
    ['hare', 'sheep', 'wolf'],
  );
  assert.deepEqual(stable.animals, []);
  assert.deepEqual(hunter.inventory, [{ kind: 'wood', quantity: 2 }]);
  settlement.setAutoHunt(false);
  assert.equal(hunter.action, 'auto');
  assert.notEqual(settlement.jobs.get(hunter.id)?.kind, 'hunt');
});
