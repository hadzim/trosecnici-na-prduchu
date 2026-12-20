import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('slévárna přidá pět objednávek najednou a kusy bez surovin počkají', async ({ page }) => {
  await page.goto('/?mapa=2406&selmy=ne');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    const foundry = {
      id: 'batch-foundry',
      kind: 'foundry',
      x: 10,
      y: 10,
      progress: 1,
      materials: {},
    };
    scene.settlement.buildings.push(foundry);
    scene.settlement.update(0, false);
    scene.settlement.storages.find((store: any) => store.id === foundry.id).items = {
      coal: 2,
      iron: 2,
    };
    scene.inspectBuilding(foundry);
  });

  const steelBatch = page.getByRole('button', { name: 'Přidat 5 objednávek: Ocel' });
  await expect(steelBatch).toHaveClass(/is-waiting/);
  await steelBatch.click();
  const steel = page.locator('[data-production-count=steel]');
  await expect(steel).toHaveText('5');
  const orders = await page.evaluate(() => {
    const scene = (window as any).prduch;
    const foundry = scene.settlement.buildings.at(-1);
    return {
      waiting: foundry.production.map((job: { waiting: boolean }) => job.waiting),
      stock: scene.settlement.storages.find((store: any) => store.id === foundry.id).items,
    };
  });
  expect(orders).toEqual({
    waiting: [false, false, true, true, true],
    stock: { iron: 0, coal: 0 },
  });

  await page.locator('[data-produce=steel]').click();
  await expect(steel).toHaveText('6');
  await page.locator('[data-cancel-produce=steel]').click();
  await expect(steel).toHaveText('5');
  const goldBatch = page.getByRole('button', { name: 'Přidat 5 objednávek: Zlatá cihla' });
  await goldBatch.click();
  await goldBatch.click();
  await expect(page.locator('[data-production-count=goldBrick]')).toHaveText('10');
});

test('minus cancels waiting orders and returns reserved inputs without overflowing factory slots', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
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
      tileAt: (x: number, y: number) => tiles[y * 20 + x],
    };
    const drops: any[] = [],
      sim = new Settlement(world, [], new Set(), drops),
      b = sim.place('toolshop', 5, 5)!;
    b.progress = 1;
    sim.update(0);
    sim.queueProduction(b.id, 'axe');
    const waiting = sim.cancelProduction(b.id, 'axe'),
      empty = b.production.length === 0 && drops.length === 0;
    const store = sim.storages.find((s: any) => s.id === b.id)!;
    store.items = { wood: 2, steel: 2 };
    sim.queueProduction(b.id, 'axe');
    sim.queueProduction(b.id, 'axe');
    sim.update(1);
    const progress = b.production[0].remaining,
      cancelled = sim.cancelProduction(b.id, 'axe'),
      reserved = { ...store.items },
      kept = b.production[0].remaining === progress;
    store.items = { wood: 5, steel: 5 };
    const active = sim.cancelProduction(b.id, 'axe'),
      duplicate = sim.cancelProduction(b.id, 'axe');
    return {
      waiting,
      empty,
      cancelled,
      reserved,
      kept,
      active,
      duplicate,
      count: b.production.length,
      items: store.items,
      drops: drops.map((d) => ({ x: d.x, y: d.y, items: d.items })),
    };
  });
  expect(r).toEqual({
    waiting: true,
    empty: true,
    cancelled: true,
    reserved: { wood: 1, steel: 1 },
    kept: true,
    active: true,
    duplicate: false,
    count: 0,
    items: { wood: 5, steel: 5 },
    drops: [
      { x: 6, y: 8, items: [{ kind: 'wood', quantity: 1 }] },
      { x: 6, y: 8, items: [{ kind: 'steel', quantity: 1 }] },
    ],
  });
});

test('construction outranks factories when mining, fetching, carrying and starting a supplied build', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { compareEconomicDemand } = await import('/src/economy.ts' as string);
    const choose = (mode: string) => {
      const tiles = Array.from({ length: 1600 }, (_, i) => ({
        x: i % 40,
        y: Math.floor(i / 40),
        terrain: 'grass',
        variant: 0,
      }));
      const objects: any[] = [
        { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
        { id: 'stone', kind: 'stone', category: 'rocks', x: 5, y: 4, variant: 0 },
        { id: 'coal', kind: 'coal', category: 'minerals', x: 6, y: 4, variant: 0 },
      ];
      const world = {
        seed: 1,
        tiles,
        objects,
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 40 && y < 40 ? tiles[y * 40 + x] : undefined,
      };
      const inventory =
        mode === 'cargo'
          ? [
              { kind: 'wood', quantity: 1 },
              { kind: 'stone', quantity: 1 },
            ]
          : mode === 'fetch'
            ? []
            : [{ kind: mode === 'build' ? 'hammer' : 'pickaxe', quantity: 1 }];
      const p = {
        id: 'worker',
        size: 1.5,
        x: 2,
        y: 2,
        health: 100,
        path: [],
        inventory,
        action: ['cargo', 'fetch'].includes(mode) ? 'carry' : 'auto',
      } as any;
      const sim = new Settlement(world, [p], new Set(objects.map((o) => `${o.x},${o.y}`)), []),
        site = sim.place('house', 12, 10)!;
      site.materials = { wood: 2, stone: mode === 'build' ? 1 : 0 };
      sim.storages[0].items = mode === 'fetch' ? { stone: 1, wood: 3 } : {};
      sim.buildings.push(
        { id: 'factory', kind: 'toolshop', x: 20, y: 10, progress: 1, materials: {} },
        { id: 'foundry', kind: 'foundry', x: 20, y: 18, progress: 1, materials: {} },
      );
      sim.update(0.1);
      return { site: site.id, job: sim.jobs.get(p.id) };
    };
    return {
      modes: Object.fromEntries(
        ['cargo', 'fetch', 'mine', 'build'].map((mode) => [mode, choose(mode)]),
      ),
      order: ['coal', 'wood', 'stone'].sort((a, b) =>
        compareEconomicDemand(a, b, { stone: 1 }, { wood: 10, coal: 5 }, { wood: 20, stone: 20 }),
      ),
    };
  });
  expect(r.modes.cargo.job).toMatchObject({ kind: 'supply', target: r.modes.cargo.site });
  expect(r.modes.fetch.job).toMatchObject({
    kind: 'withdraw',
    item: 'stone',
    goal: r.modes.fetch.site,
  });
  expect(r.modes.mine.job).toMatchObject({ kind: 'resource', target: 'stone' });
  expect(r.modes.build.job).toMatchObject({ kind: 'build', target: r.modes.build.site });
  expect(r.order).toEqual(['stone', 'wood', 'coal']);
});
