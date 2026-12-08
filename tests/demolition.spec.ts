import { test, expect } from '@playwright/test';

test('bourání vrací polovinu skutečně vložených surovin, uvolní půdorys a neopakuje odměnu ani ID', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement, COSTS, footprint } = await import('/src/settlement.ts' as string);
    const person = structuredClone((window as any).prduch.people[0]);
    Object.assign(person, { x: 1, y: 1, path: [] });
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 40 && y < 40 ? { x, y, terrain: 'grass' } : undefined,
    };
    const blocked = new Set<string>(),
      drops: any[] = [],
      sim = new Settlement(world, [person], blocked, drops),
      cases: any[] = [];
    for (const [kind, progress, materials] of [
      ['house', 0, {}],
      ['house', 0, { wood: 1, stone: 1 }],
      ['warehouse', 0, { wood: 2, stone: 1 }],
      ['warehouse', 0.5, { wood: 3, stone: 2 }],
      ['house', 1, COSTS.house],
      ['warehouse', 1, COSTS.warehouse],
      ['tower', 1, COSTS.tower],
    ] as any[]) {
      const b = sim.place(kind, 5 + cases.length * 4, 5);
      b.progress = progress;
      b.materials = materials;
      const before = drops.length,
        removed = sim.demolish(b.id),
        refund = drops.slice(before).flatMap((d) => d.items);
      const freed = footprint(kind, b.x, b.y).every((c: any) => !blocked.has(`${c.x},${c.y}`));
      const count = drops.length,
        repeat = sim.demolish(b.id);
      cases.push({ removed, refund, freed, repeat, unchanged: drops.length === count });
    }
    const a = sim.place('tower', 4, 15),
      b = sim.place('tower', 8, 15),
      c = sim.place('tower', 12, 15);
    sim.demolish(b.id);
    const d = sim.place('tower', 16, 15);
    return {
      cases,
      unique: new Set([a.id, b.id, c.id, d.id]).size,
      alive: sim.buildings.map((b: any) => b.id),
      expected: [a.id, c.id, d.id],
      wreck: sim.demolish('wreck-store'),
    };
  });
  expect(result.cases.map((c: any) => c.refund)).toEqual([
    [],
    [],
    [{ kind: 'wood', quantity: 1 }],
    [
      { kind: 'wood', quantity: 1 },
      { kind: 'stone', quantity: 1 },
    ],
    [{ kind: 'wood', quantity: 1 }],
    [
      { kind: 'wood', quantity: 1 },
      { kind: 'stone', quantity: 1 },
    ],
    [
      { kind: 'wood', quantity: 1 },
      { kind: 'stone', quantity: 1 },
    ],
  ]);
  expect(result.cases.every((c: any) => c.removed && c.freed && !c.repeat && c.unchanged)).toBe(
    true,
  );
  expect(result.unique).toBe(4);
  expect(result.alive).toEqual(result.expected);
  expect(result.wreck).toBe(false);
});

test('zásoby skladu i nesený náklad zůstanou zachované, lidé opustí dům a zruší se související práce', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement, COSTS } = await import('/src/settlement.ts' as string);
    const people = structuredClone((window as any).prduch.people.slice(0, 4));
    people.forEach((p: any, i: number) =>
      Object.assign(p, { x: 2 + i, y: 3, path: [], inventory: [], action: 'move' }),
    );
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 30 && y < 30 ? { x, y, terrain: 'grass' } : undefined,
    };
    const drops: any[] = [],
      sim = new Settlement(world, people, new Set(), drops),
      warehouse = sim.place('warehouse', 8, 8);
    warehouse.progress = 1;
    warehouse.materials = { ...COSTS.warehouse };
    sim.storages.push({
      id: warehouse.id,
      x: 8,
      y: 8,
      size: 3,
      capacity: 50,
      items: { wood: 4, stone: 3, axe: 2, gold: 1 },
    });
    people[0].inventory = [
      { kind: 'wood', quantity: 1 },
      { kind: 'hammer', quantity: 1 },
    ];
    people[0].x = 4.5;
    people[0].path = [
      { x: 5, y: 3 },
      { x: 6, y: 3 },
    ];
    sim.jobs.set(people[0].id, { kind: 'deposit', target: warehouse.id, progress: 0 });
    sim.jobs.set(people[1].id, {
      kind: 'withdraw',
      target: 'wreck-store',
      goal: warehouse.id,
      item: 'wood',
      progress: 0,
    });
    sim.jobs.set(people[2].id, { kind: 'resource', target: 'unrelated-tree', progress: 0 });
    sim.buildingTargets.set(people[3].id, warehouse.id);
    sim.jobs.set(people[3].id, {
      kind: 'tool',
      target: 'wreck-store',
      tool: 'hammer',
      progress: 0,
    });
    const wreckBefore = structuredClone(sim.storages[0]);
    sim.demolish(warehouse.id);
    const goods: Record<string, number> = {};
    for (const pile of drops)
      for (const item of pile.items) goods[item.kind] = (goods[item.kind] ?? 0) + item.quantity;
    const jobs = [...sim.jobs.keys()],
      cargo = structuredClone(people[0].inventory),
      path = structuredClone(people[0].path),
      wreck = structuredClone(sim.storages[0]);
    const house = sim.place('house', 15, 15);
    house.progress = 1;
    house.materials = { ...COSTS.house };
    people[0].sheltered = house.id;
    people[1].sheltered = house.id;
    sim.jobs.set(people[3].id, { kind: 'shelter', target: house.id, progress: 0 });
    sim.demolish(house.id);
    return {
      goods,
      jobs,
      expectedJob: people[2].id,
      cargo,
      path,
      wreck,
      wreckBefore,
      stores: sim.storages.length,
      sheltered: people.some((p: any) => p.sheltered),
      arrival: sim.jobs.has(people[3].id),
    };
  });
  expect(result.goods).toEqual({ wood: 5, stone: 4, axe: 2, gold: 1 });
  expect(result.jobs).toEqual([result.expectedJob]);
  expect(result.cargo).toEqual([
    { kind: 'wood', quantity: 1 },
    { kind: 'hammer', quantity: 1 },
  ]);
  expect(result.path).toEqual([{ x: 5, y: 3 }]);
  expect(result.wreck).toEqual(result.wreckBefore);
  expect(result.stores).toBe(1);
  expect(result.sheltered).toBe(false);
  expect(result.arrival).toBe(false);
});

for (const mobile of [false, true])
  test(`rozestavěný dům, hotový sklad i věž lze zbourat z detailu (${mobile ? 'mobil' : 'počítač'})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
        isMobile: mobile,
        hasTouch: mobile,
      }),
      page = await context.newPage();
    await page.goto('http://localhost:5173/?mapa=2406');
    await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
    for (const kind of ['house', 'warehouse', 'tower']) {
      const building = await page.evaluate(async (kind) => {
        const s = (window as any).prduch,
          { COSTS } = await import('/src/settlement.ts' as string);
        s.setMotion(true);
        const t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, kind)),
          b = s.settlement.place(kind, t.x, t.y);
        b.progress = kind === 'house' ? 0.4 : 1;
        b.materials = { ...COSTS[kind] };
        if (kind === 'warehouse')
          s.settlement.storages.push({
            id: b.id,
            x: b.x,
            y: b.y,
            size: 3,
            capacity: 50,
            items: { wood: 3, hammer: 1 },
          });
        s.drawSettlement();
        s.inspectBuilding(b);
        s.cameras.main.setZoom(1).centerOn((t.x - t.y) * 40, (t.x + t.y) * 20 - 1660 - 50);
        return { id: b.id, x: b.x, y: b.y };
      }, kind);
      await expect(page.locator('#demolish-building')).toBeVisible();
      await expect(page.locator('.demolition-refund')).toContainText('Dřevo 1');
      if (kind === 'warehouse')
        await expect(page.locator('#storage-detail')).toContainText('Kladivo');
      await page.locator('#demolish-building').click();
      await expect(page.locator('#tile-detail h2')).toHaveText(
        `Políčko [${building.x + 1}, ${building.y + 1}]`,
      );
      await expect(page.locator('#ground-detail')).toContainText('Dřevo');
      const result = await page.evaluate(
        ({ id, kind }) => {
          const s = (window as any).prduch,
            remaining = s.settlement.buildings.some((b: any) => b.id === id);
          return {
            remaining,
            art: s.buildingArt.has(id),
            label: s.buildingLabels.has(id),
            store: s.settlement.storages.some((b: any) => b.id === id),
            goods: s.deathSites
              .filter((d: any) => d.ownerId === id || d.ownerId === `${id}-storage`)
              .flatMap((d: any) => d.items),
            visible: s.groundItems.size,
          };
        },
        { id: building.id, kind },
      );
      expect(result.remaining || result.art || result.label || result.store).toBe(false);
      expect(result.visible).toBeGreaterThan(0);
      expect(result.goods).toEqual(
        kind === 'house'
          ? [{ kind: 'wood', quantity: 1 }]
          : kind === 'warehouse'
            ? [
                { kind: 'wood', quantity: 1 },
                { kind: 'stone', quantity: 1 },
                { kind: 'wood', quantity: 3 },
                { kind: 'hammer', quantity: 1 },
              ]
            : [
                { kind: 'wood', quantity: 1 },
                { kind: 'stone', quantity: 1 },
              ],
      );
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    }
    await context.close();
  });
