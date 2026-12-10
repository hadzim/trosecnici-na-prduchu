import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPath, findPathToAny } from '../../src/settlers';
import type { Terrain, World } from '../../src/world';

function corridor(length: number, slow: Terrain): World {
  return {
    seed: 1,
    objects: [],
    tiles: [],
    tileAt: (x, y) =>
      x >= 0 && x <= length && (y === 0 || y === 1)
        ? { x, y, variant: 0, terrain: y === 0 && x > 0 && x < length ? slow : 'grass' }
        : undefined,
  };
}

test('a longer grass detour can beat either sand or shallow water', () => {
  for (const [terrain, length] of [
    ['sand', 12],
    ['shallows', 5],
  ] as const) {
    const goal = { x: length, y: 0 };
    const path = findPath(corridor(length, terrain), new Set(), { x: 0, y: 0 }, goal)!;
    assert.equal(path.length, length + 2);
    assert.ok(path.slice(0, -1).every((cell) => cell.y === 1));
    assert.deepEqual(path.at(-1), goal);
  }
});

test('a short stretch of sand is still worth crossing and obstacles are respected', () => {
  const world = corridor(4, 'sand');
  assert.deepEqual(
    findPath(world, new Set(), { x: 0, y: 0 }, { x: 4, y: 0 }),
    [1, 2, 3, 4].map((x) => ({ x, y: 0 })),
  );
  assert.equal(findPath(world, new Set(['2,0', '2,1']), { x: 0, y: 0 }, { x: 4, y: 0 }), null);
});

test('multiple approach points compete by time instead of number of steps', () => {
  const path = findPathToAny(corridor(8, 'shallows'), new Set(), { x: 0, y: 0 }, [
    { x: 2, y: 0 },
    { x: 2, y: 1 },
  ]);
  assert.deepEqual(path, [
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ]);
});
