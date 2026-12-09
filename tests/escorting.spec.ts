import { test, expect } from '@playwright/test';

test('led animal stays on map and its walking sprite follows even with wildlife paused', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const result = await page.evaluate(async () => {
    const s = (window as any).prduch;
    const { toWorld } = await import('/src/world.ts' as string);
    s.scene.pause();
    s.setMotion(true);
    const tile = s.world.tiles.find(
      (t: any) =>
        s.settlement.canPlace(t.x, t.y, 'stable') &&
        Array.from({ length: 28 }, (_, i) => ({
          x: t.x - 2 + (i % 7),
          y: t.y - 1 + Math.floor(i / 7),
        })).every(
          (c) => s.world.tileAt(c.x, c.y)?.terrain === 'grass' && !s.blocked.has(`${c.x},${c.y}`),
        ),
    );
    if (!tile) throw Error('Missing clear preview site');
    const stable = s.settlement.place('stable', tile.x, tile.y);
    stable.progress = 1;
    const animal = s.world.objects.find((o: any) => o.kind === 'sheep'),
      person = s.people[0];
    Object.assign(animal, { x: tile.x - 1, y: tile.y + 1 });
    Object.assign(person, {
      x: tile.x - 2,
      y: tile.y + 1,
      inventory: [{ kind: 'rope', quantity: 1 }],
      equipment: [],
      path: [],
    });
    s.settlement.setAction(person, 'catch');
    const caught = s.settlement.capture(person, animal);
    const before = { x: animal.x, y: animal.y };
    for (let i = 0; i < 20; i++) s.update(s.time.now + i * 50, 50);
    const position = toWorld(animal.x, animal.y),
      sprite = s.sprites.get(animal.id);
    const walking = {
      onMap: s.world.objects.includes(animal),
      reserved: stable.incomingAnimals,
      inside: stable.animals.length,
      moved: Math.hypot(animal.x - before.x, animal.y - before.y),
      spriteError: Math.abs(sprite.x - position.x),
    };
    for (let i = 20; i < 800 && animal.ledBy; i++) s.update(s.time.now + i * 50, 50);
    return {
      caught,
      walking,
      arrived: stable.animals.some((a: any) => a.id === animal.id),
      onMapAfter: s.world.objects.includes(animal),
      reservedAfter: stable.incomingAnimals,
    };
  });
  expect(result.caught).toBe(true);
  expect(result.walking.onMap).toBe(true);
  expect(result.walking.reserved).toBe(1);
  expect(result.walking.inside).toBe(0);
  expect(result.walking.moved).toBeGreaterThan(0);
  expect(result.walking.spriteError).toBeLessThan(0.01);
  expect(result.arrived).toBe(true);
  expect(result.onMapAfter).toBe(false);
  expect(result.reservedAfter).toBe(0);
});
