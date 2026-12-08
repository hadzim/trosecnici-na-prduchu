import { test, expect } from '@playwright/test';

test('velikost rozhoduje o cestě pod stromem a souš stále blokují kameny i stavby', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { findPath, buildable } = await import('/src/settlers.ts' as string);
    const tiles = Array.from({ length: 5 }, (_, x) => ({ x, y: 0, terrain: 'grass', variant: 0 }));
    const tree = {
      id: 'tree',
      kind: 'pine',
      category: 'trees',
      x: 2,
      y: 0,
      variant: 0,
      trunkHeight: 0.5,
    };
    const world = {
      tiles,
      objects: [tree],
      tileAt: (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y),
    };
    const blocked = new Set(['2,0']);
    const route = (size: number) => findPath(world, blocked, { x: 0, y: 0, size }, { x: 4, y: 0 });
    const rabbit = route(0.3),
      wolf = route(0.95),
      person = route(1.5),
      building = buildable(world, blocked, { x: 2, y: 0 });
    tree.trunkHeight = 2;
    const tall = route(1.5);
    blocked.add('3,0');
    const rock = route(0.3);
    return { rabbit, wolf, person, building, tall, rock };
  });
  expect(result.rabbit).toHaveLength(4);
  expect(result.wolf).toBeNull();
  expect(result.person).toBeNull();
  expect(result.building).toBe(false);
  expect(result.tall).toHaveLength(4);
  expect(result.rock).toBeNull();
});

test('strom na stejném políčku zakrývá obyvatele správně a dovolí jeho výběr', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    const tree = s.world.objects.find((o: any) => o.category === 'trees' && o.trunkHeight >= 1.5),
      p = s.people[0];
    Object.assign(p, { x: tree.x, y: tree.y, path: [], action: 'move' });
    s.update(1000, 0);
    const sprite = s.sprites.get(tree.id),
      person = s.peopleSprites.get(p.id);
    const occupied = {
      front: sprite.depth > person.depth,
      alpha: sprite.alpha,
      size: p.size,
      height: tree.trunkHeight,
    };
    p.x += 2;
    s.update(1000, 0);
    return { occupied, restored: sprite.alpha };
  });
  expect(result.occupied.front).toBe(true);
  expect(result.occupied.alpha).toBeLessThan(1);
  expect(result.occupied.size).toBeLessThanOrEqual(result.occupied.height);
  expect(result.restored).toBe(1);
});
