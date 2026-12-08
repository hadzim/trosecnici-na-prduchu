import { test, expect } from '@playwright/test';

for (const material of ['wood', 'stone'])
  test(`${material}: po těžbě jde náklad na stavby i při plném skladu`, async ({ page }) => {
    await page.goto('/?mapa=2406');
    await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
    const result = await page.evaluate(async (material) => {
      const { Settlement } = await import('/src/settlement.ts' as string),
        { advanceSettler } = await import('/src/settlers.ts' as string);
      const p = structuredClone((window as any).prduch.people[0]);
      const tool = material === 'wood' ? 'axe' : 'pickaxe';
      Object.assign(p, {
        x: 4,
        y: 2,
        path: [],
        inventory: [{ kind: tool, quantity: 1 }],
        action: material === 'wood' ? 'chop' : 'stone',
      });
      const source = {
        id: 'source',
        kind: material === 'wood' ? 'pine' : 'stone',
        category: material === 'wood' ? 'trees' : 'rocks',
        x: 5,
        y: 2,
        variant: 0,
      };
      const world = {
        objects: [
          { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
          source,
        ],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 16 && y < 12 ? { x, y, terrain: 'grass' } : undefined,
      };
      const simDrops: any[] = [];
      const sim = new Settlement(world, [p], new Set(['1,1', '5,2']), simDrops);
      sim.storages[0].items = { gold: 10 };
      const near = sim.place('house', 8, 3),
        far = sim.place('house', 11, 3);
      sim.target(p, source);
      const run = () => {
        sim.update(0.1);
        advanceSettler(p, 0.1);
      };
      for (let i = 0; i < 400 && world.objects.some((o) => o.id === 'source'); i++) run();
      const harvested = {
        job: structuredClone(sim.jobs.get(p.id)),
        materials: near.materials[material] ?? 0,
      };
      for (let i = 0; i < 500; i++) run();
      const beforeUnload = {
        near: near.materials[material],
        far: far.materials[material],
        inventory: structuredClone(p.inventory),
        stock: structuredClone(sim.stock),
        ground: simDrops
          .flatMap((d) => d.items)
          .filter((i) => i.kind === material)
          .reduce((n, i) => n + i.quantity, 0),
      };
      sim.storages[0].items.gold = 0;
      for (let i = 0; i < 300; i++) run();
      return { harvested, beforeUnload, stock: sim.stock, inventory: p.inventory, nearId: near.id };
    }, material);
    expect(result.harvested.job.kind).toBe('loot');
    expect(result.harvested.materials).toBe(0);
    const needed = material === 'wood' ? 2 : 1,
      tool = material === 'wood' ? 'axe' : 'pickaxe';
    expect(result.beforeUnload.near).toBe(needed);
    expect(result.beforeUnload.far).toBe(needed);
    expect(result.beforeUnload.stock.gold).toBe(10);
    expect(result.beforeUnload.stock[material] ?? 0).toBe(0);
    expect(result.beforeUnload.ground).toBe(1);
    expect(result.stock[material]).toBe(1);
    expect(result.inventory).toEqual([{ kind: tool, quantity: 1 }]);
  });

test('dva nosiči nepřeplní stavbu a přesunou přebytky na další parcelu', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string);
    const people = structuredClone((window as any).prduch.people.slice(0, 2));
    people.forEach((p: any, i: number) =>
      Object.assign(p, {
        x: 2,
        y: 2 + i,
        path: [],
        inventory: [{ kind: 'wood', quantity: 2 }],
        action: 'carry',
      }),
    );
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 16 && y < 12 ? { x, y, terrain: 'grass' } : undefined,
    };
    const drops = [{ ownerId: 'tree', x: 2, y: 2, items: [{ kind: 'wood', quantity: 2 }] }];
    const sim = new Settlement(world, people, new Set(['1,1']), drops);
    sim.storages[0].items = { gold: 10 };
    const near = sim.place('house', 7, 3),
      far = sim.place('house', 10, 3);
    sim.update(0.1);
    const initial = people.map((p: any) => sim.jobs.get(p.id)?.target);
    for (let i = 0; i < 600; i++) {
      sim.update(0.1);
      people.forEach((p: any) => advanceSettler(p, 0.1));
    }
    const cargo = people.reduce(
      (n: number, p: any) => n + p.inventory.reduce((n: number, i: any) => n + i.quantity, 0),
      0,
    );
    const ground = drops.flatMap((d) => d.items).reduce((n, i) => n + i.quantity, 0);
    sim.storages[0].items.gold = 0;
    for (let i = 0; i < 300; i++) {
      sim.update(0.1);
      people.forEach((p: any) => advanceSettler(p, 0.1));
    }
    return {
      initial,
      nearId: near.id,
      near: near.materials.wood,
      far: far.materials.wood,
      cargo,
      ground,
      stock: sim.stock.wood,
    };
  });
  expect(result.initial).toEqual([result.nearId, result.nearId]);
  expect(result.near).toBe(2);
  expect(result.far).toBe(2);
  expect(result.cargo + result.ground).toBe(2);
  expect(result.stock).toBe(2);
});

test('nedostupná parcela nezablokuje zásobování dosažitelné stavby', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string);
    const p = structuredClone((window as any).prduch.people[0]);
    Object.assign(p, {
      x: 2,
      y: 3,
      path: [],
      inventory: [{ kind: 'wood', quantity: 2 }],
      action: 'move',
    });
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 16 && y < 12 ? { x, y, terrain: 'grass' } : undefined,
    };
    const blocked = new Set(['1,1']),
      sim = new Settlement(world, [p], blocked, []);
    sim.storages[0].items = {};
    const closed = sim.place('house', 5, 3),
      open = sim.place('house', 10, 3);
    for (let x = 4; x <= 7; x++)
      for (let y = 2; y <= 5; y++)
        if (x === 4 || x === 7 || y === 2 || y === 5) blocked.add(`${x},${y}`);
    for (let i = 0; i < 300; i++) {
      sim.update(0.1);
      advanceSettler(p, 0.1);
    }
    return { closed: closed.materials.wood ?? 0, open: open.materials.wood };
  });
  expect(result).toEqual({ closed: 0, open: 2 });
});
