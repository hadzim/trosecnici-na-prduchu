import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('completed expandable stables request wood for each extension and stop when stocked or blocked', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
    const tiles = Array.from({ length: 1600 }, (_, i) => ({
      x: i % 40,
      y: Math.floor(i / 40),
      terrain: 'grass',
      variant: 0,
    }));
    const world = {
      seed: 1,
      tiles,
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 40 && y < 40 ? tiles[y * 40 + x] : undefined,
    };
    const blocked = new Set(['0,0']),
      sim = new Settlement(world, [], blocked, []),
      b = sim.place('stable', 10, 10)!;
    sim.storages[0].items = {};
    const construction = { ...sim.demand };
    b.progress = 1;
    const empty = { ...sim.demand };
    sim.storages[0].items.wood = 2;
    const partial = { ...sim.demand };
    sim.storages[0].items.wood = 3;
    const stocked = { ...sim.demand },
      expanded = sim.expandCorral(b.id),
      renewed = { ...sim.demand };
    const second = sim.place('stable', 25, 25)!;
    second.progress = 1;
    const both = { ...sim.demand };
    sim.storages.push({
      id: 'factory',
      x: 1,
      y: 1,
      size: 3,
      capacity: 10,
      factory: 'toolshop',
      items: { wood: 5 },
    });
    const factoryExcluded = sim.corralWood === 0 && !sim.expandCorral(b.id);
    for (const t of tiles) blocked.add(`${t.x},${t.y}`);
    return {
      construction,
      empty,
      partial,
      stocked,
      expanded,
      renewed,
      both,
      factoryExcluded,
      blocked: sim.demand,
    };
  });
  expect(r).toEqual({
    construction: { wood: 6, stone: 5 },
    empty: { wood: 3 },
    partial: { wood: 1 },
    stocked: {},
    expanded: true,
    renewed: { wood: 3 },
    both: { wood: 6 },
    factoryExcluded: true,
    blocked: {},
  });
});

for (const ground of [false, true])
  test(`automatic workers stock expansion wood using ${ground ? 'existing logs' : 'newly felled trees'}`, async ({
    page,
  }) => {
    const r = await page.evaluate(async (ground) => {
      const { Settlement } = await import('/src/settlement.ts' as string),
        { advanceSettler } = await import('/src/settlers.ts' as string);
      const tiles = Array.from({ length: 900 }, (_, i) => ({
        x: i % 30,
        y: Math.floor(i / 30),
        terrain: 'grass',
        variant: 0,
      }));
      const objects: any[] = [
        { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
        { id: 'tree', kind: 'pine', category: 'trees', x: 5, y: 3, variant: 0 },
      ];
      const world = {
        seed: 1,
        tiles,
        objects,
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 30 && y < 30 ? tiles[y * 30 + x] : undefined,
      };
      const p = {
        id: 'worker',
        size: 1.5,
        x: 4,
        y: 3,
        health: 100,
        path: [],
        inventory: [{ kind: 'axe', quantity: 1 }],
        action: 'auto',
      } as any;
      const drops = ground
        ? [{ ownerId: 'logs', x: 6, y: 3, items: [{ kind: 'wood', quantity: 1 }] }]
        : [];
      const sim = new Settlement(world, [p], new Set(['1,1', '5,3']), drops),
        b = sim.place('stable', 12, 10)!;
      b.progress = 1;
      sim.storages[0].items = { wood: 2 };
      sim.update(0.1);
      const first = sim.jobs.get(p.id)?.kind;
      for (let i = 0; i < 2000 && sim.corralWood < 3; i++) {
        sim.update(0.1);
        advanceSettler(p, 0.1, world);
      }
      return {
        first,
        wood: sim.corralWood,
        demand: sim.demand,
        tree: world.objects.some((o) => o.id === 'tree'),
        area: b.corral.length,
      };
    }, ground);
    expect(r.first).toBe(ground ? 'loot' : 'resource');
    expect(r.wood).toBe(3);
    expect(r.demand).toEqual({});
    expect(r.tree).toBe(ground);
    expect(r.area).toBe(4);
  });
