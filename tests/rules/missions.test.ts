import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CannonBattle, aim, shot, onArc } from '../../src/cannon';
import { Campaign } from '../../src/campaign';
import {
  equipArchers,
  MISSIONS,
  prepareCrew,
  mineProducts,
  type MissionId,
} from '../../src/missions';
import { shapeIsland, immigrants } from '../../src/mission-world';
import { generateWorld } from '../../src/world';
import { WildlifeSimulation } from '../../src/wildlife';
import { advanceSettler, createSettlers, key, type DeathSite } from '../../src/settlers';
import { Settlement, type BuildingKind } from '../../src/settlement';
import { inventoryTotals } from '../../src/inventory';
import { days } from '../../src/game-time';

test('the first cannon shot starts the clock, misses allow a retry and pirates can sink us', () => {
  const battle = new CannonBattle();
  battle.advance(100);
  assert.equal(battle.pirates[0].fuse, 10);
  const miss = aim(1, 1);
  const ball = shot(miss);
  assert.deepEqual(onArc(ball, 1), ball.to);
  assert.ok(onArc(ball, 0.5).y < ball.to.y);
  battle.fire(miss);
  battle.fire(aim(-0.36, 0.54));
  battle.advance(1.2);
  assert.equal(battle.sunk, 0);
  assert.equal(battle.bursts[0].kind, 'miss');
  assert.ok(battle.canShoot);
  battle.advance(30);
  assert.equal(battle.state, 'lost');
  assert.equal(battle.hearts, 0);
  assert.equal(battle.canShoot, false);
});

test('a late hit cannot undo an incoming cannonball', () => {
  const battle = new CannonBattle();
  battle.fire(aim(1, 0));
  battle.advance(9.4);
  battle.fire(aim(-0.36, 0.54));
  battle.advance(1);
  assert.equal(battle.sunk, 1);
  assert.equal(battle.incoming.length, 1);
  assert.equal(battle.hearts, 3);
  battle.advance(1.8);
  assert.equal(battle.hearts, 2);
  assert.equal(battle.wave, 1);
});

test('six aimed shots win all three waves without taking damage', () => {
  const battle = new CannonBattle();
  for (const [side, power] of [
    [-0.36, 0.54],
    [0.66, 0.27],
    [-0.72, 0.81],
    [-0.85, 0.31],
    [0.08, 0.87],
    [0.85, 0.47],
  ]) {
    const direction = aim(side, power);
    assert.ok(battle.target(shot(direction)));
    battle.fire(direction);
    battle.advance(3);
  }
  assert.equal(battle.state, 'won');
  assert.equal(battle.hearts, 3);
  assert.equal(battle.sunk, 6);
});

function mission(id: MissionId, crew = [2, 4, 7, 9]) {
  const world = generateWorld(MISSIONS[id].seed);
  shapeIsland(world, id);
  const blocked = new Set(
    world.objects.filter((o) => o.category !== 'predators' && o.category !== 'animals').map(key),
  );
  const people = prepareCrew(createSettlers(world, blocked), crew);
  const drops: DeathSite[] = [];
  const campaign = new Campaign(0, id);
  const s = new Settlement(world, people, blocked, drops, campaign);
  if (id === 6 || id === 7) equipArchers(people, s.storages[0].items, id);
  const wildlife = new WildlifeSimulation(world, people, blocked, () => [], {
    immigrants: immigrants(id),
  });
  function tick(time: number) {
    for (let i = 0; i < time * 4; i++) {
      s.update(0.25, false);
      people.forEach((p) => advanceSettler(p, 0.25, world));
    }
  }
  const wreck = world.objects.find((o) => o.kind === 'wreck')!;
  const byDistance = [...world.tiles].sort(
    (a, b) => Math.hypot(a.x - wreck.x, a.y - wreck.y) - Math.hypot(b.x - wreck.x, b.y - wreck.y),
  );
  function place(kind: BuildingKind) {
    const t = byDistance.find((t) => s.canPlace(t.x, t.y, kind))!;
    assert.ok(t, 'site for ' + kind);
    return s.place(kind, t.x, t.y)!;
  }
  return { s, place, tick, people, drops, world, campaign, wildlife };
}

test('Prduch has no big cats even after immigration and completed services work', () => {
  const { s, place, tick, people, drops, wildlife, world } = mission(1);
  wildlife.update(days(5));
  assert.deepEqual(
    [...new Set(world.objects.filter((o) => o.category === 'predators').map((o) => o.kind))].sort(),
    ['bear', 'wolf'],
  );
  const herb = place('herbalist'),
    mine = place('mine'),
    armory = place('armory');
  herb.progress = mine.progress = armory.progress = 1;
  s.update(0, false);
  const [patient, miner, student] = people;
  patient.health = 1;
  assert.ok(s.missionWork(patient, herb));
  assert.ok(!s.missionWork(miner, mine, 'wood'));
  const product = mineProducts(mine)[1];
  assert.ok(s.missionWork(miner, mine, product));
  assert.ok(!s.missionWork(student, armory));
  s.setAction(people[3], 'carry');
  tick(55);
  assert.equal(patient.health, 100);
  assert.ok(drops.some((d) => d.ownerId === mine.id));
  assert.ok(s.missionWork(student, armory));
  tick(45);
  assert.equal(student.warrior, true);
  assert.equal(s.storages.find((st) => st.id === armory.id)!.items.sword, 0);
});

test('four automatic workers can build the whole village from the initial load', () => {
  const { s, place, tick, people, campaign } = mission(1, [0, 1, 2, 3]);
  const sites = ['house', 'house', 'herbalist', 'armory', 'school', 'mine', 'harbor'] as const;
  for (const kind of sites) place(kind);
  for (const p of people) s.setAction(p, 'auto');
  for (let second = 0; second < 1500 && !campaign.complete; second += 10) tick(10);
  assert.ok(
    campaign.complete,
    JSON.stringify([s.storages, s.buildings, people.map((p) => [p.workStatus, p.inventory])]),
  );
});

test('the oasis supplies enough material to construct both workshops and forge the crossbow', () => {
  const { s, people, world, place, campaign, tick, drops } = mission(3);
  assert.ok(
    world.tiles.filter((t) => t.terrain === 'sand').length >
      world.tiles.filter((t) => t.terrain === 'grass').length * 3,
  );
  assert.deepEqual(
    [
      ...new Set(
        world.objects
          .filter((o) => o.category === 'animals' || o.category === 'predators')
          .map((o) => o.kind),
      ),
    ].sort(),
    ['camel', 'fennec', 'snake', 'vulture'],
  );
  const foundry = place('foundry'),
    smithy = place('smithy');
  for (const p of people) s.setAction(p, 'auto');
  let steel = false,
    ordered = false;
  for (let second = 0; second < 1200 && !campaign.complete; second += 5) {
    tick(5);
    if (!steel && foundry.progress === 1) steel = s.queueProduction(foundry.id, 'steel');
    if (!ordered && smithy.progress === 1) ordered = s.queueProduction(smithy.id, 'crossbow');
  }
  assert.ok(
    campaign.complete,
    JSON.stringify([s.storages, s.buildings, people.map((p) => [p.workStatus, p.inventory])]),
  );
  assert.ok(drops.some((d) => d.ownerId === smithy.id));
});

test('the three equipped explorers can defeat the guards even with wildlife moving', () => {
  const { world, campaign, s, people, wildlife } = mission(4, [0, 1, 2, 3]);
  const queen = world.objects.find((o) => o.kind === 'queen')!;
  const guards = world.objects.filter((o) => o.kind === 'cobra');
  equipArchers(people, s.storages[0].items);
  for (const [index, g] of guards.entries()) assert.ok(s.hunt(people[index], g));
  let taming = false;
  for (let i = 0; i < 900 && !campaign.complete; i++) {
    s.update(0.2, false);
    for (const p of people) advanceSettler(p, 0.2, world);
    wildlife.update(0.2);
    if (!s.cobraCount && !taming) {
      s.setAction(people[3], 'catch');
      taming = s.target(people[3], queen);
    }
  }
  assert.ok(
    campaign.complete,
    JSON.stringify([s.cobraCount, people.map((p) => [p.health, p.workStatus, p.inventory])]),
  );
});

test('queen survives hunting, requires guards defeated and an actual rope, then follows her friend', () => {
  const { world, campaign, s, tick, people, wildlife } = mission(4);
  const queen = world.objects.find((o) => o.kind === 'queen')!;
  const guards = world.objects.filter((o) => o.kind === 'cobra');
  const friend = people[3];
  assert.equal(guards.length, 3);
  s.setAction(friend, 'catch');
  assert.equal(s.target(friend, queen), false);
  for (const [index, g] of guards.entries()) {
    const p = people[index];
    assert.ok(s.takeEquipment(p, 'crossbow'));
    tick(6);
    assert.equal(s.hunt(p, g), false);
    assert.ok(s.takeEquipment(p, 'arrow'));
    tick(6);
    assert.equal(s.hunt(p, queen), false);
    assert.ok(s.hunt(p, g));
    tick(120);
    assert.equal(world.objects.includes(g), false);
    assert.deepEqual(p.inventory, [{ kind: 'crossbow', quantity: 1 }]);
  }
  assert.ok(s.target(friend, queen));
  tick(4);
  assert.ok(friend.inventory.some((i) => i.kind === 'rope'));
  tick(116);
  assert.ok(campaign.complete);
  assert.equal(queen.tamedBy, friend.id);
  assert.equal(s.storages[0].items.rope, 2);
  wildlife.update(0.2);
  assert.equal(s.cobraCount, 0);
});

test('a smithy on Stone Island receives mined crystals, and only the finished arrow wins', () => {
  const { s, place, tick, people, campaign, drops, world } = mission(5);
  const crystals = world.objects.filter((o) => o.kind === 'poison');
  assert.ok(crystals.length > 0);
  const b = place('smithy');
  for (const p of people) s.setAction(p, 'auto');
  for (let i = 0; i < 180 && b.progress < 1; i++) tick(5);
  assert.equal(b.progress, 1);
  tick(1);
  assert.ok(s.queueProduction(b.id, 'poisonArrow'));
  assert.ok(!campaign.complete);
  for (let i = 0; i < 80 && !campaign.complete; i++) tick(5);
  assert.ok(
    campaign.complete,
    JSON.stringify([s.storages, people.map((p) => [p.action, p.inventory, p.workStatus])]),
  );
  assert.ok(crystals.some((o) => (o.ore ?? 0) < 10));
  // A nearby porter may already have picked it up by the end of the tick.
  assert.equal(inventoryTotals(people, s.storages, drops, s.buildings).poisonArrow?.total, 1);
});
test('hunt a snake and carry its skin to the tailor for a real quiver', () => {
  const { s, place, tick, people, campaign, drops, world } = mission(6);
  const snake = world.objects.find((o) => o.kind === 'snake')!;
  assert.ok(!s.canPlace(1, 1, 'harbor'));
  const b = place('tailor');
  assert.ok(s.hunt(people[0], snake));
  tick(70);
  assert.ok(!world.objects.includes(snake));
  assert.ok(drops.some((d) => d.ownerId === snake.id && d.items[0]?.kind === 'snakeSkin'));
  for (const p of people) s.setAction(p, 'auto');
  for (let i = 0; i < 180 && b.progress < 1; i++) tick(5);
  tick(1);
  assert.equal(b.progress, 1);
  assert.ok(s.queueProduction(b.id, 'quiver'));
  assert.ok(!campaign.complete);
  for (let i = 0; i < 80 && !campaign.complete; i++) tick(5);
  assert.ok(
    campaign.complete,
    JSON.stringify([s.storages, people.map((p) => [p.action, p.inventory, p.workStatus])]),
  );
  assert.equal(inventoryTotals(people, s.storages, drops, s.buildings).quiver?.total, 1);
});
test('a quiver carries five arrows, reloads from storage, and drops its contents when taken off', () => {
  const { s, people, tick, drops } = mission(6);
  const person = people[0];
  s.dropHeld(person, 'arrow');
  s.storages[0].items.quiver = 1;
  assert.ok(s.takeEquipment(person, 'quiver'));
  tick(8);
  assert.ok(s.equip(person, 'quiver'));
  s.storages[0].items.poisonArrow = 7;
  assert.ok(s.takeEquipment(person, 'poisonArrow'));
  tick(8);
  assert.equal(person.equipment?.find((i) => i.kind === 'poisonArrow')?.quantity, 5);
  assert.equal(person.inventory.length, 1);
  assert.equal(s.storages[0].items.poisonArrow, 2);
  assert.ok(s.unequip(person, 'quiver'));
  assert.equal(person.equipment?.length, 0);
  assert.ok(drops.some((d) => d.items.some((i) => i.kind === 'poisonArrow' && i.quantity === 5)));
});
test('heroes rescue the enchanted bear and defeat the ice camp, even with live enemies', () => {
  const { s, people, campaign, world, wildlife } = mission(7, [0, 1, 2, 3]);
  const bear = world.objects.find((o) => o.kind === 'polarBear')!,
    wizard = world.objects.find((o) => o.kind === 'wizard')!;
  const bandits = world.objects.filter((o) => o.kind === 'bandit');
  assert.equal(bandits.length, 3);
  assert.ok(people.every((p) => p.health === 100));
  const ammo = people[0].equipment!.find((i) => i.kind === 'poisonArrow')!;
  ammo.kind = 'arrow';
  assert.equal(s.hunt(people[0], bear), false);
  assert.equal(s.hunt(people[0], wizard), false);
  assert.ok(s.hunt(people[0], bandits[0]));
  ammo.kind = 'poisonArrow';
  for (const [index, p] of people.entries()) assert.ok(s.hunt(p, [...bandits, bear][index]));
  let sent = false;
  for (let i = 0; i < 800 && !campaign.complete; i++) {
    s.update(0.2, false);
    for (const p of people) advanceSettler(p, 0.2, world);
    wildlife.update(0.2);
    if (!sent && s.iceEnemies.length === 1) {
      assert.ok(!campaign.complete);
      assert.ok(bear.tamedBy);
      assert.equal(s.hunt(people[0], bear), false);
      for (const p of people) assert.ok(s.hunt(p, wizard));
      sent = true;
    }
  }
  assert.ok(
    campaign.complete,
    JSON.stringify([s.iceEnemies, people.map((p) => [p.health, p.workStatus, p.equipment])]),
  );
  assert.ok(world.objects.includes(bear));
  assert.equal(s.iceEnemies.length, 0);
  assert.equal(
    people
      .flatMap((p) => p.equipment ?? [])
      .reduce((n, i) => n + (i.kind === 'poisonArrow' ? i.quantity : 0), 0),
    12,
  );
});
