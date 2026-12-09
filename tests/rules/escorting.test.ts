import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Settlement } from '../../src/settlement';
import { advanceSettler, type Settler } from '../../src/settlers';
import { WildlifeSimulation } from '../../src/wildlife';
import type { World, WorldObject, Species } from '../../src/world';

function fixture(kind: Species = 'sheep') {
  const animal: WorldObject = {
    id: 'animal',
    kind,
    category: 'animals',
    x: 3,
    y: 2,
    variant: 0,
    health: 70,
    sex: 'male',
    age: 10000,
  };
  const world: World = {
    seed: 1,
    tiles: [],
    objects: [animal],
    tileAt: (x, y) =>
      x >= 0 && y >= 0 && x < 25 && y < 25 ? { x, y, terrain: 'grass', variant: 0 } : undefined,
  };
  const person: Settler = {
    id: 'person',
    name: 'Test',
    description: '',
    appearance: 'ninja',
    color: 0,
    size: 1.5,
    x: 2,
    y: 2,
    spawn: { x: 2, y: 2 },
    inventory: [{ kind: 'rope', quantity: 1 }],
    health: 100,
    path: [],
    action: 'catch',
  };
  const people = [person],
    blocked = new Set<string>(),
    sim = new Settlement(world, people, blocked, []);
  const stable = sim.place('stable', 12, 8)!;
  stable.progress = 1;
  const catchNow = () => {
    sim.jobs.set(person.id, { kind: 'resource', target: animal.id, progress: 1 });
    sim.update(0);
  };
  const step = (dt = 0.1) => {
    sim.update(dt, false);
    for (const p of people) advanceSettler(p, dt, world);
  };
  return { animal, world, person, people, sim, stable, blocked, catchNow, step };
}
for (const kind of ['sheep', 'horse', 'donkey'] as const)
  test(`${kind} walks behind handler and enters pen only on arrival`, () => {
    const f = fixture(kind);
    f.catchNow();
    assert.equal(f.animal.ledBy, f.person.id);
    assert.equal(f.stable.animals?.length ?? 0, 0);
    assert.equal(f.world.objects.includes(f.animal), true);
    assert.equal(f.animal.x, 3);
    assert.equal(f.stable.incomingAnimals, 1);
    const wildlife = new WildlifeSimulation(f.world, f.people, f.blocked);
    let moved = false;
    for (let i = 0; i < 800 && f.animal.ledBy; i++) {
      const prev: { x: number; y: number } = { x: f.animal.x, y: f.animal.y };
      f.step();
      wildlife.update(0.1);
      assert.ok(
        Math.hypot(f.animal.x - prev.x, f.animal.y - prev.y) <= 0.166,
        'animal cannot teleport',
      );
      if (f.animal.x !== 3 || f.animal.y !== 2) moved = true;
    }
    assert.ok(moved);
    assert.equal(f.stable.incomingAnimals, 0);
    assert.equal(f.stable.animals?.length, 1);
    assert.equal(f.stable.animals![0].id, f.animal.id);
    assert.equal(f.world.objects.includes(f.animal), false);
    assert.ok(f.stable.corral!.some((c) => c.x === f.animal.x && c.y === f.animal.y));
  });

for (const reason of ['order', 'death', 'demolition', 'obstacle'] as const)
  test(`escort interrupted by ${reason} releases in place and frees capacity`, () => {
    const f = fixture();
    f.catchNow();
    f.step();
    const before = { x: f.animal.x, y: f.animal.y };
    if (reason === 'order') f.sim.setAction(f.person, 'move');
    if (reason === 'death') f.person.health = 0;
    if (reason === 'demolition') f.sim.demolish(f.stable.id);
    if (reason === 'obstacle') {
      const next = f.person.path[0];
      f.blocked.add(`${next.x},${next.y}`);
    }
    f.step();
    assert.equal(f.animal.ledBy, undefined);
    assert.equal(f.stable.incomingAnimals, 0);
    assert.deepEqual({ x: f.animal.x, y: f.animal.y }, before);
    assert.equal(f.world.objects.includes(f.animal), true);
  });

test('incoming animals reserve the last pen space against a second capture', () => {
  const f = fixture();
  f.catchNow();
  const second = { ...f.person, id: 'other', path: [], inventory: [{ kind: 'rope', quantity: 1 }] };
  f.people.push(second);
  const other = { ...f.animal, id: 'other-animal', ledBy: undefined };
  f.world.objects.push(other);
  f.sim.jobs.set(second.id, { kind: 'resource', target: other.id, progress: 1 });
  f.sim.update(0);
  assert.equal(other.ledBy, undefined);
  assert.equal(f.stable.incomingAnimals, 1);
});

test('handler waits across shallow water and both follow a detour around obstacles', () => {
  const f = fixture();
  for (let y = 0; y < 10; y++) f.blocked.add(`7,${y}`);
  f.world.tileAt = (x, y) =>
    x >= 0 && y >= 0 && x < 25 && y < 25
      ? { x, y, terrain: x < 7 ? 'shallows' : 'grass', variant: 0 }
      : undefined;
  f.catchNow();
  assert.ok(f.animal.ledBy);
  for (let i = 0; i < 1800 && f.animal.ledBy; i++) {
    f.step();
    assert.ok(Math.hypot(f.person.x - f.animal.x, f.person.y - f.animal.y) < 2.5);
    assert.equal(Math.round(f.animal.x) === 7 && Math.round(f.animal.y) < 10, false);
  }
  assert.equal(f.stable.animals?.length, 1);
});
