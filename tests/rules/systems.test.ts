import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareEconomicDemand } from '../../src/economy';
import { inventoryTotals } from '../../src/inventory';
import { generateWorld } from '../../src/world';
import { createSettlers } from '../../src/settlers';
import { Settlement } from '../../src/settlement';
import type { Building } from '../../src/definitions';
import type { DeathSite } from '../../src/settlers';
import { GameSimulation } from '../../src/simulation';
import { GameCalendar, days } from '../../src/game-time';
import { WildlifeSimulation } from '../../src/wildlife';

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

test('construction outranks a much larger factory or reserve request', () => {
  assert.ok(compareEconomicDemand('wood', 'coal', { wood: 1 }, { coal: 50 }, { coal: 100 }) < 0);
  assert.ok(compareEconomicDemand('coal', 'stone', {}, { coal: 1 }, { stone: 20 }) < 0);
  assert.ok(compareEconomicDemand('wood', 'stone', { wood: 2, stone: 2 }, {}) < 0);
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

test('cancelling waiting orders never refunds unconsumed ingredients', () => {
  const f = factory();
  f.settlement.queueProduction('foundry', 'steel');
  assert.equal(f.settlement.cancelProduction('foundry', 'steel'), true);
  assert.deepEqual(f.store.items, {});
  assert.equal(f.drops.length, 0);
  assert.equal(f.settlement.cancelProduction('foundry', 'steel'), false);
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
