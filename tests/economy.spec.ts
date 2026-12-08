import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('demand selects stone instead of gold, coal instead of stocked iron, and wood on a tie', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { compareDemand, ITEM_PRIORITY } = await import('/src/economy.ts' as string);
    const fixture = () => {
      const tiles = Array.from({ length: 900 }, (_, i) => ({
        x: i % 30,
        y: Math.floor(i / 30),
        terrain: 'grass',
        variant: 0,
      }));
      const objects: any[] = [
        { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
        { id: 'gold', kind: 'gold', category: 'minerals', x: 5, y: 2, variant: 0 },
        { id: 'iron', kind: 'iron', category: 'minerals', x: 5, y: 4, variant: 0 },
        { id: 'coal', kind: 'coal', category: 'minerals', x: 8, y: 4, variant: 0 },
        { id: 'stone', kind: 'stone', category: 'rocks', x: 6, y: 6, variant: 0 },
        { id: 'wood', kind: 'pine', category: 'trees', x: 7, y: 6, variant: 0 },
      ];
      const world = {
        seed: 1,
        tiles,
        objects,
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 30 && y < 30 ? tiles[y * 30 + x] : undefined,
      };
      const person = {
        id: 'worker',
        x: 4,
        y: 3,
        size: 1.5,
        health: 100,
        path: [],
        inventory: [{ kind: 'pickaxe', quantity: 1 }],
        action: 'auto',
      } as any;
      const sim = new Settlement(world, [person], new Set(objects.map((o) => `${o.x},${o.y}`)), []);
      return { sim, person };
    };
    const stone = fixture(),
      site = stone.sim.place('house', 12, 10)!;
    site.materials.wood = 2;
    stone.sim.update(0.1);
    const coal = fixture();
    coal.sim.buildings.push({
      id: 'foundry',
      kind: 'foundry',
      x: 12,
      y: 10,
      progress: 1,
      materials: {},
    });
    coal.sim.updateProduction(0);
    const store = coal.sim.storages.find((s: any) => s.id === 'foundry');
    store.items = { iron: 5, coal: 0 };
    coal.sim.update(0.1);
    const coalJob = structuredClone(coal.sim.jobs.get('worker')),
      coalDemand = { ...coal.sim.demand };
    const priority = fixture();
    priority.sim.buildings.push({
      id: 'foundry',
      kind: 'foundry',
      x: 12,
      y: 10,
      progress: 1,
      materials: {},
    });
    priority.sim.updateProduction(0);
    priority.sim.storages.find((s: any) => s.id === 'foundry').items = { iron: 5 };
    priority.sim.place('house', 22, 10)!.materials.wood = 2;
    priority.sim.storages[0].items.wood = 1;
    priority.sim.update(0.1);
    store.items.coal = 5;
    const full = { ...coal.sim.demand };
    coal.sim.queueProduction('foundry', 'steel');
    const renewed = { ...coal.sim.demand };
    const tie = fixture(),
      house = tie.sim.place('house', 12, 10)!;
    house.materials.wood = 1;
    tie.person.inventory = [{ kind: 'axe', quantity: 1 }];
    tie.sim.update(0.1);
    const transport = fixture();
    transport.person.inventory = [];
    transport.sim.buildings.push({
      id: 'foundry',
      kind: 'foundry',
      x: 12,
      y: 10,
      progress: 1,
      materials: {},
    });
    transport.sim.updateProduction(0);
    transport.sim.storages.find((s: any) => s.id === 'foundry').items = { iron: 5 };
    transport.sim.storages[0].items.coal = 3;
    transport.sim.update(0.1);
    return {
      stone: stone.sim.jobs.get('worker')?.target,
      coal: coalJob.target,
      priority: priority.sim.jobs.get('worker')?.target,
      coalDemand,
      full,
      renewed,
      tie: tie.sim.jobs.get('worker')?.target,
      transport: transport.sim.jobs.get('worker'),
      order: ['gold', 'sword', 'axe', 'stone', 'wood'].sort((a, b) => compareDemand(a, b, {})),
      ranks: ITEM_PRIORITY,
    };
  });
  expect(r.stone).toBe('stone');
  expect(r.coal).toBe('coal');
  expect(r.priority).toBe('stone');
  expect(r.coalDemand).toEqual({ coal: 5 });
  expect(r.full).toEqual({});
  expect(r.renewed).toEqual({ iron: 1, coal: 1 });
  expect(r.tie).toBe('wood');
  expect(r.transport).toMatchObject({ kind: 'withdraw', item: 'coal', goal: 'foundry' });
  expect(r.order).toEqual(['wood', 'stone', 'axe', 'sword', 'gold']);
});

test('available ground goods are delivered before harvesting, with no duplicate harvest for reserved supply', async ({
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
    const world = {
      seed: 1,
      tiles,
      objects: [
        { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
        { id: 'tree', kind: 'pine', category: 'trees', x: 4, y: 2, variant: 0 },
        { id: 'rock', kind: 'stone', category: 'rocks', x: 5, y: 3, variant: 0 },
      ],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
    };
    const people = [0, 1].map((i) => ({
      id: 'worker' + i,
      x: 2,
      y: 3 + i,
      size: 1.5,
      health: 100,
      path: [],
      inventory: [{ kind: 'axe', quantity: 1 }],
      action: 'auto',
    })) as any[];
    const drops = [{ ownerId: 'tree', x: 3, y: 3, items: [{ kind: 'wood', quantity: 2 }] }],
      sim = new Settlement(world, people, new Set(['1,1', '4,2', '5,3']), drops),
      site = sim.place('house', 10, 8)!;
    site.materials.stone = 1;
    sim.update(0.1);
    const first = people.map((p) => structuredClone(sim.jobs.get(p.id))),
      picked = people.some((p) => p.inventory.some((i: any) => i.kind === 'wood'));
    for (let i = 0; i < 600 && (site.materials.wood ?? 0) < 2; i++) {
      sim.update(0.1);
      for (const p of people) advanceSettler(p, 0.1, world);
    }
    return {
      first,
      picked,
      materials: site.materials,
      tree: world.objects.some((o) => o.id === 'tree'),
      demand: sim.demand,
      resources: [...sim.jobs.values()].filter((j: any) => j.kind === 'resource').length,
    };
  });
  expect(r.picked).toBe(true);
  expect(r.first.every((j: any) => !j || j.kind !== 'resource')).toBe(true);
  expect(r.materials).toEqual({ wood: 2, stone: 1 });
  expect(r.tree).toBe(true);
  expect(r.demand).toEqual({});
});

test('automatic mining physically fills the foundry with coal without mining iron or gold', async ({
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
      { id: 'gold', kind: 'gold', category: 'minerals', x: 4, y: 3, ore: 10, variant: 0 },
      { id: 'iron', kind: 'iron', category: 'minerals', x: 5, y: 3, ore: 10, variant: 0 },
      { id: 'coal', kind: 'coal', category: 'minerals', x: 8, y: 4, ore: 10, variant: 0 },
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
      x: 4,
      y: 2,
      health: 100,
      path: [],
      inventory: [{ kind: 'pickaxe', quantity: 1 }],
      action: 'auto',
    } as any;
    const sim = new Settlement(world, [p], new Set(objects.map((o) => `${o.x},${o.y}`)), []),
      b = sim.place('foundry', 10, 7)!;
    b.progress = 1;
    sim.updateProduction(0);
    const store = sim.storages.find((s: any) => s.id === b.id)!;
    store.items = { iron: 5 };
    let max = 0;
    for (let i = 0; i < 4000 && (store.items.coal ?? 0) < 5; i++) {
      sim.update(0.1);
      advanceSettler(p, 0.1, world);
      max = Math.max(max, ...(Object.values(store.items) as number[]));
    }
    return {
      items: store.items,
      demand: sim.demand,
      ores: objects.filter((o) => o.category === 'minerals').map((o) => [o.kind, o.ore]),
      max,
    };
  });
  expect(r.items.coal).toBe(5);
  expect(r.items.iron).toBe(5);
  expect(r.max).toBe(5);
  expect(r.demand).toEqual({});
  expect(r.ores).toEqual([
    ['gold', 10],
    ['iron', 10],
    ['coal', 5],
  ]);
});

test('ready waiting orders prefer the output with greater demand', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
    const tiles = Array.from({ length: 900 }, (_, i) => ({
      x: i % 30,
      y: Math.floor(i / 30),
      terrain: 'grass',
      variant: 0,
    }));
    const world = {
      seed: 1,
      tiles,
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
      tileAt: (x: number, y: number) => tiles[y * 30 + x],
    };
    const sim = new Settlement(world, [], new Set(), []),
      b = sim.place('toolshop', 5, 5)!,
      smithy = sim.place('smithy', 15, 5)!;
    b.progress = smithy.progress = 1;
    sim.update(0);
    sim.queueProduction(b.id, 'axe');
    sim.queueProduction(b.id, 'rope');
    sim.storages.find((s: any) => s.id === b.id)!.items = { wood: 2, steel: 1 };
    sim.update(0.1);
    return {
      current: b.production[0].item,
      waiting: b.production[1].waiting,
      ropeDemand: sim.demand.rope,
    };
  });
  expect(r).toEqual({ current: 'rope', waiting: true, ropeDemand: 5 });
});

test('repeated production orders wait for physical inputs and never create free demolition refunds', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { RECIPES } = await import('/src/production.ts' as string);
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
    const orders = Array.from({ length: 7 }, () => sim.queueProduction(b.id, 'axe')),
      store = sim.storages.find((s: any) => s.id === b.id)!;
    sim.update(100);
    const waiting = b.production.filter((j: any) => j.waiting).length,
      empty = drops.length;
    store.items = { wood: 1, steel: 1 };
    sim.update(RECIPES.axe.seconds);
    const first = {
      outputs: drops
        .flatMap((d) => d.items)
        .filter((i) => i.kind === 'axe')
        .reduce((n, i) => n + i.quantity, 0),
      queued: b.production.length,
      items: { ...store.items },
    };
    store.items = { wood: 1, steel: 1 };
    sim.update(RECIPES.axe.seconds);
    const second = drops
        .flatMap((d) => d.items)
        .filter((i) => i.kind === 'axe')
        .reduce((n, i) => n + i.quantity, 0),
      remaining = b.production.length;
    sim.demolish(b.id);
    return {
      orders,
      waiting,
      empty,
      first,
      second,
      remaining,
      steel: drops
        .flatMap((d) => d.items)
        .filter((i) => i.kind === 'steel')
        .reduce((n, i) => n + i.quantity, 0),
    };
  });
  expect(r.orders).toEqual(Array(7).fill(true));
  expect(r.waiting).toBe(7);
  expect(r.empty).toBe(0);
  expect(r.first).toEqual({ outputs: 1, queued: 6, items: { wood: 0, steel: 0 } });
  expect(r.second).toBe(2);
  expect(r.remaining).toBe(5);
  expect(r.steel).toBe(0);
});

test('workshop button queues repeated waiting orders and starts when ingredients arrive', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 20000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    const b = { id: 'queue-fixture', kind: 'toolshop', x: 10, y: 10, progress: 1, materials: {} };
    s.settlement.buildings.push(b);
    s.settlement.update(0);
    s.inspectBuilding(b);
  });
  const button = page.locator('[data-produce=axe]'),
    minus = page.locator('[data-cancel-produce=axe]'),
    count = page.locator('[data-production-count=axe]');
  await expect(button).toBeEnabled();
  await expect(button).toHaveText('+');
  await expect(button).toHaveAttribute('title', /Vyrobit až to půjde/);
  await expect(button).toHaveClass(/is-waiting/);
  await expect(minus).toBeDisabled();
  await expect(count).toHaveText('0');
  for (let i = 0; i < 3; i++) await button.click();
  await expect(count).toHaveText('3');
  await minus.click();
  await expect(count).toHaveText('2');
  await button.click();
  await expect(count).toHaveText('3');
  await expect(page.locator('#building-detail')).toContainText('3× Sekera');
  await expect(page.locator('#building-detail')).toContainText('Čeká na suroviny.');
  const result = await page.evaluate(async () => {
    const { RECIPES } = await import('/src/production.ts' as string),
      s = (window as any).prduch,
      sim = s.settlement;
    const store = sim.storages.find((s: any) => s.id === 'queue-fixture');
    store.items = { wood: 1, steel: 1 };
    sim.update(RECIPES.axe.seconds);
    s.inspectBuilding(sim.buildings.find((b: any) => b.id === 'queue-fixture'));
    return {
      queued: sim.buildings.find((b: any) => b.id === 'queue-fixture').production.length,
      products: s.deathSites
        .filter((d: any) => d.ownerId === 'queue-fixture')
        .flatMap((d: any) => d.items)
        .filter((i: any) => i.kind === 'axe')
        .reduce((n: number, i: any) => n + i.quantity, 0),
    };
  });
  expect(result).toEqual({ queued: 2, products: 1 });
  await expect(page.locator('#building-detail')).toContainText('2× Sekera');
  await expect(count).toHaveText('2');
});
