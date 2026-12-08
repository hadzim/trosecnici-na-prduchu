import { test, expect } from '@playwright/test';

test('release preserves animals, cancels training and refuses an obstructed exit', async ({
  page,
}) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
      variant: 0,
    }));
    const world = {
      seed: 1,
      tiles,
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
    };
    const blocked = new Set(['0,0']),
      sim = new Settlement(world, [], blocked, []),
      b = sim.place('stable', 5, 5);
    b.progress = 1;
    b.animals = [
      {
        id: 'donor',
        kind: 'donkey',
        sex: 'female',
        age: 10000,
        health: 45,
        hunger: 12,
        thirst: 23,
        fatigue: 4,
        pregnancy: 30,
        breedingCooldown: 15,
        motherId: 'mother',
        variant: 2,
      },
    ];
    b.donkeyTraining = { animalId: 'donor', remaining: 10 };
    sim.corralSimulation(b).sync();
    const original = new Set(blocked);
    for (const t of tiles) blocked.add(`${t.x},${t.y}`);
    const refused =
      !sim.releaseAnimal(b.id, 'donor') &&
      b.animals.length === 1 &&
      !!b.donkeyTraining &&
      sim.released.length === 0;
    blocked.clear();
    for (const key of original) blocked.add(key);
    const success = sim.releaseAnimal(b.id, 'donor'),
      duplicate = sim.releaseAnimal(b.id, 'donor'),
      released = sim.released[0];
    const wildlife = new WildlifeSimulation(world, [], blocked),
      agent = wildlife.adopt(released);
    return {
      refused,
      success,
      duplicate,
      animals: b.animals.length,
      training: b.donkeyTraining ?? null,
      corral: sim.corralSimulation(b).sync().length,
      outside:
        !b.corral.some((c: any) => c.x === released.x && c.y === released.y) &&
        !blocked.has(`${released.x},${released.y}`),
      animal: {
        id: released.id,
        sex: released.sex,
        age: released.age,
        health: released.health,
        motherId: released.motherId,
        variant: released.variant,
      },
      needs: {
        hunger: agent.hunger,
        thirst: agent.thirst,
        fatigue: agent.fatigue,
        pregnancy: agent.pregnancy,
        breedingCooldown: agent.breedingCooldown,
      },
    };
  });
  expect(r).toEqual({
    refused: true,
    success: true,
    duplicate: false,
    animals: 0,
    training: null,
    corral: 0,
    outside: true,
    animal: { id: 'donor', sex: 'female', age: 10000, health: 45, motherId: 'mother', variant: 2 },
    needs: { hunger: 12, thirst: 23, fatigue: 4, pregnancy: 30, breedingCooldown: 15 },
  });
});

test('stable button releases the selected animal onto the island immediately', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 20000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    const tile = s.world.tiles.find(
      (t: any) =>
        s.settlement.canPlace(t.x, t.y, 'stable') && s.settlement.canPlace(t.x + 5, t.y, 'house'),
    );
    s.placeBuilding('stable', tile.x, tile.y);
    const b = s.settlement.buildings.find((b: any) => b.kind === 'stable');
    b.progress = 1;
    b.animals = [{ id: 'release-fixture', kind: 'sheep', sex: 'female', age: 360, health: 40 }];
    s.drawSettlement();
    s.syncStableAnimals(0);
    s.inspectBuilding(b);
  });
  await page.locator('[data-release-animal="release-fixture"]').click();
  await expect(page.locator('#stable-count')).toHaveText('Obsazeno 0 / 1 zvířat');
  await expect(page.locator('[data-release-animal]')).toHaveCount(0);
  const r = await page.evaluate(() => {
    const s = (window as any).prduch;
    return {
      wild: s.wildlife.agents.filter((a: any) => a.object.id === 'release-fixture').length,
      world: s.world.objects.filter((a: any) => a.id === 'release-fixture').length,
      pen: s.stableAnimals.has('release-fixture'),
      sprite: s.sprites.has('release-fixture'),
    };
  });
  expect(r).toEqual({ wild: 1, world: 1, pen: false, sprite: true });
});
