import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('reserve targets count ordinary storage, renew after consumption and never outrank real demand', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { compareDemand } = await import('/src/economy.ts' as string);
    const tiles = Array.from({ length: 900 }, (_, i) => ({
      x: i % 30,
      y: Math.floor(i / 30),
      terrain: 'grass',
      variant: 0,
    }));
    const objects: any[] = [
      { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
      { id: 'wood', kind: 'pine', category: 'trees', x: 5, y: 2, variant: 0 },
      { id: 'stone', kind: 'stone', category: 'rocks', x: 6, y: 3, variant: 0 },
      { id: 'coal', kind: 'coal', category: 'minerals', x: 7, y: 3, variant: 0 },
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
      inventory: [{ kind: 'pickaxe', quantity: 1 }],
      action: 'auto',
    } as any;
    const sim = new Settlement(world, [p], new Set(objects.map((o) => `${o.x},${o.y}`)), []);
    const empty = sim.reserveDemand;
    sim.storages[0].capacity = 100;
    sim.storages[0].items = { wood: 20, stone: 20 };
    const full = sim.reserveDemand;
    sim.storages[0].items.wood = 16;
    const consumed = sim.reserveDemand;
    sim.storages[0].items = {};
    const foundry = sim.place('foundry', 12, 10)!;
    foundry.progress = 1;
    sim.updateProduction(0);
    sim.storages.find((s: any) => s.id === foundry.id)!.items = { iron: 5, coal: 4 };
    sim.update(0.1);
    const coal = sim.jobs.get(p.id)?.target;
    sim.setAction(p, 'auto');
    p.path = [];
    sim.storages.find((s: any) => s.id === foundry.id)!.items.coal = 5;
    const site = sim.place('house', 20, 10)!;
    site.materials.wood = 2;
    sim.update(1.1);
    const stone = sim.jobs.get(p.id)?.target;
    return {
      empty,
      full,
      consumed,
      coal,
      stone,
      real: sim.demand,
      order: ['wood', 'coal'].sort((a, b) =>
        compareDemand(a, b, { coal: 1 }, { wood: 20, stone: 20 }),
      ),
    };
  });
  expect(r.empty).toEqual({ wood: 20, stone: 20 });
  expect(r.full).toEqual({});
  expect(r.consumed).toEqual({ wood: 4 });
  expect(r.coal).toBe('coal');
  expect(r.stone).toBe('stone');
  expect(r.real).toEqual({ stone: 1 });
  expect(r.order).toEqual(['coal', 'wood']);
});

test('automatic workers bring reserves to twenty of each and then stop harvesting', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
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
      ...Array.from({ length: 5 }, (_, i) => ({
        id: 'tree' + i,
        kind: 'pine',
        category: 'trees',
        x: 5 + i,
        y: 3,
        variant: 0,
      })),
      ...Array.from({ length: 8 }, (_, i) => ({
        id: 'rock' + i,
        kind: 'stone',
        category: 'rocks',
        x: 5 + i,
        y: 6,
        variant: 0,
      })),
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
      x: 3,
      y: 3,
      health: 100,
      path: [],
      inventory: [{ kind: 'axe', quantity: 1 }],
      action: 'auto',
    } as any;
    const sim = new Settlement(world, [p], new Set(objects.map((o) => `${o.x},${o.y}`)), []);
    sim.storages[0].capacity = 100;
    sim.storages[0].items = { pickaxe: 1 };
    const step = () => {
      sim.update(0.1);
      advanceSettler(p, 0.1, world);
    };
    for (let i = 0; i < 12000 && Object.keys(sim.reserveDemand).length; i++) step();
    const stock = { ...sim.stock },
      remaining = world.objects.length;
    for (let i = 0; i < 500; i++) step();
    return {
      stock,
      demand: sim.reserveDemand,
      stopped: world.objects.length === remaining,
      remaining: world.objects.filter((o) => o.category !== 'landmarks').length,
    };
  });
  expect(r.stock.wood).toBe(20);
  expect(r.stock.stone).toBe(20);
  expect(r.demand).toEqual({});
  expect(r.stopped).toBe(true);
  expect(r.remaining).toBeGreaterThan(0);
});

test('loose reserve materials are moved before harvesting and a full warehouse blocks reserve work', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string);
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
      variant: 0,
    }));
    const objects: any[] = [
      { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
      { id: 'rock', kind: 'stone', category: 'rocks', x: 8, y: 4, variant: 0 },
    ];
    const world = {
      seed: 1,
      tiles,
      objects,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
    };
    const p = {
      id: 'worker',
      size: 1.5,
      x: 3,
      y: 3,
      health: 100,
      path: [],
      inventory: [{ kind: 'pickaxe', quantity: 1 }],
      action: 'auto',
    } as any;
    const sim = new Settlement(world, [p], new Set(['1,1', '8,4']), [
      { x: 6, y: 3, ownerId: 'loose', items: [{ kind: 'stone', quantity: 1 }] },
    ]);
    sim.storages[0].capacity = 100;
    sim.storages[0].items = { wood: 20, stone: 19 };
    sim.update(0.1);
    const first = sim.jobs.get(p.id)?.kind;
    for (let i = 0; i < 500 && (sim.stock.stone ?? 0) < 20; i++) {
      sim.update(0.1);
      advanceSettler(p, 0.1, world);
    }
    const stock = sim.stock.stone;
    sim.setAction(p, 'auto');
    p.path = [];
    p.inventory = [{ kind: 'pickaxe', quantity: 1 }];
    sim.storages[0].capacity = 1;
    sim.storages[0].items = { gold: 1 };
    sim.update(0.1);
    return {
      first,
      stock,
      rock: world.objects.some((o) => o.id === 'rock'),
      full: sim.jobs.get(p.id)?.kind ?? null,
    };
  });
  expect(r.first).toBe('loot');
  expect(r.stock).toBe(20);
  expect(r.rock).toBe(true);
  expect(r.full).not.toBe('resource');
});
