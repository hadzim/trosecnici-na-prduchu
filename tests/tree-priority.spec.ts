import { test, expect } from '@playwright/test';

test('woodcutters prefer storage, then other buildings, and respect explicit tree orders', async ({
  page,
}) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
    const choose = (mode: string) => {
      const tiles = Array.from({ length: 1600 }, (_, i) => ({
        x: i % 40,
        y: Math.floor(i / 40),
        terrain: 'grass',
        variant: 0,
      }));
      const objects: any[] = [
        { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 },
        { id: 'near-person', kind: 'oak', category: 'trees', x: 24, y: 20, variant: 0 },
        { id: 'near-building', kind: 'oak', category: 'trees', x: 22, y: 13, variant: 0 },
        { id: 'near-storage', kind: 'oak', category: 'trees', x: 14, y: 10, variant: 0 },
      ];
      if (mode === 'building' || mode === 'remote')
        objects.splice(
          objects.findIndex((o) => o.id === 'near-storage'),
          1,
        );
      if (mode === 'remote')
        objects.splice(
          objects.findIndex((o) => o.id === 'near-building'),
          1,
        );
      const world = {
        seed: 1,
        tiles,
        objects,
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 40 && y < 40 ? tiles[y * 40 + x] : undefined,
      };
      const p = {
        id: 'worker',
        size: 1.5,
        x: 25,
        y: 20,
        health: 100,
        path: [],
        inventory: [{ kind: 'axe', quantity: 1 }],
        action: mode === 'auto' ? 'auto' : 'chop',
      } as any;
      const blocked = new Set(objects.map((o) => `${o.x},${o.y}`)),
        sim = new Settlement(world, [p], blocked, []);
      sim.storages.push({ id: 'warehouse', x: 10, y: 10, size: 3, capacity: 100, items: {} });
      sim.buildings.push({ id: 'house', kind: 'house', x: 22, y: 10, progress: 1, materials: {} });
      if (mode === 'unreachable')
        for (const [x, y] of [
          [13, 10],
          [15, 10],
          [14, 9],
          [14, 11],
        ])
          blocked.add(`${x},${y}`);
      if (mode === 'explicit')
        sim.target(
          p,
          objects.find((o) => o.id === 'near-person'),
        );
      else sim.update(0.1);
      return sim.jobs.get(p.id)?.target;
    };
    return Object.fromEntries(
      ['storage', 'building', 'remote', 'explicit', 'unreachable', 'auto'].map((mode) => [
        mode,
        choose(mode),
      ]),
    );
  });
  expect(r).toEqual({
    storage: 'near-storage',
    building: 'near-building',
    remote: 'near-person',
    explicit: 'near-person',
    unreachable: 'near-building',
    auto: 'near-storage',
  });
});
