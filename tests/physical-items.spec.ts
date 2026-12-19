import { test, expect } from '@playwright/test';

test('strom vytvoří pět klád na zemi a dřevorubec se sekerou nosí po jedné', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler, inventoryCount } = await import('/src/settlers.ts' as string);
    const p = structuredClone((window as any).prduch.people[0]);
    Object.assign(p, {
      x: 4,
      y: 2,
      path: [],
      inventory: [{ kind: 'axe', quantity: 1 }],
      action: 'chop',
    });
    const tree = { id: 'tree', kind: 'pine', category: 'trees', x: 5, y: 2, variant: 0 };
    const world = {
      objects: [
        { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
        tree,
      ],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 16 && y < 16 ? { x, y, terrain: 'grass' } : undefined,
    };
    const drops: any[] = [],
      sim = new Settlement(world, [p], new Set(['1,1', '5,2']), drops);
    sim.storages[0].items = { pickaxe: 1, hammer: 1 };
    sim.target(p, tree);
    let max = 0,
      carried = 0;
    const run = () => {
      sim.update(0.1);
      max = Math.max(max, inventoryCount(p));
      carried = Math.max(carried, p.inventory.find((i: any) => i.kind === 'wood')?.quantity ?? 0);
      advanceSettler(p, 0.1);
    };
    for (let i = 0; i < 400 && world.objects.some((o) => o.id === 'tree'); i++) run();
    const afterHarvest = { drops: structuredClone(drops), inventory: structuredClone(p.inventory) };
    for (let i = 0; i < 600; i++) run();
    return {
      afterHarvest,
      max,
      carried,
      stock: sim.stock,
      ground: drops
        .flatMap((d) => d.items)
        .filter((i) => i.kind === 'wood')
        .reduce((n, i) => n + i.quantity, 0),
      inventory: p.inventory,
    };
  });
  expect(result.afterHarvest.inventory).toEqual([{ kind: 'axe', quantity: 1 }]);
  expect(result.afterHarvest.drops).toEqual([
    { ownerId: 'tree', x: 5, y: 2, items: [{ kind: 'wood', quantity: 5 }] },
  ]);
  expect(result.max).toBe(2);
  expect(result.carried).toBe(1);
  expect(result.stock.wood).toBe(5);
  expect(result.ground).toBe(0);
  expect(result.inventory).toEqual([{ kind: 'axe', quantity: 1 }]);
});

test('dva nosiči zachovají každý kus při souběžném vyzvedávání a plném skladu', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler, inventoryCount } = await import('/src/settlers.ts' as string);
    const people = structuredClone((window as any).prduch.people.slice(0, 2));
    people.forEach((p: any, i: number) =>
      Object.assign(p, { x: 2, y: 2 + i, path: [], inventory: [], action: 'carry' }),
    );
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 16 && y < 16 ? { x, y, terrain: 'grass' } : undefined,
    };
    const drops = [{ ownerId: 'tree', x: 4, y: 3, items: [{ kind: 'wood', quantity: 5 }] }],
      sim = new Settlement(world, people, new Set(['1,1']), drops);
    sim.storages[0].items = { gold: 5 };
    const first = sim.place('house', 8, 3);
    let conserved = true,
      capacity = true,
      overfunded = false;
    const run = (steps: number) => {
      for (let i = 0; i < steps; i++) {
        sim.update(0.1);
        people.forEach((p: any) => {
          capacity &&= inventoryCount(p) <= 2;
          advanceSettler(p, 0.1);
        });
        const total =
          (sim.stock.wood ?? 0) +
          sim.buildings.reduce((n: number, b: any) => n + (b.materials.wood ?? 0), 0) +
          people.reduce(
            (n: number, p: any) =>
              n +
              p.inventory
                .filter((i: any) => i.kind === 'wood')
                .reduce((n: number, i: any) => n + i.quantity, 0),
            0,
          ) +
          drops
            .flatMap((d) => d.items)
            .filter((i) => i.kind === 'wood')
            .reduce((n, i) => n + i.quantity, 0);
        conserved &&= total === 5;
        overfunded ||= sim.buildings.some((b: any) => (b.materials.wood ?? 0) > 2);
      }
    };
    run(500);
    const firstWood = first.materials.wood;
    const second = sim.place('house', 11, 3);
    run(500);
    sim.storages[0].capacity = 50;
    run(500);
    return {
      conserved,
      capacity,
      overfunded,
      firstWood,
      secondWood: second.materials.wood,
      stored: sim.stock.wood,
    };
  });
  expect(result).toEqual({
    conserved: true,
    capacity: true,
    overfunded: false,
    firstWood: 2,
    secondWood: 2,
    stored: 1,
  });
});

test('na mapě je každý volný, nesený a dodaný kus samostatně vidět', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(() => {
    const s = (window as any).prduch,
      p = s.people[0];
    s.scene.pause();
    const pile = { ownerId: 'tree', x: p.x + 1, y: p.y, items: [{ kind: 'wood', quantity: 5 }] };
    s.deathSites.push(pile);
    s.syncGroundItems();
    const five = s.groundItems.size;
    pile.items[0].quantity = 4;
    p.inventory = [
      { kind: 'axe', quantity: 1 },
      { kind: 'wood', quantity: 1 },
    ];
    s.syncHeldItems(p, 0);
    s.syncGroundItems();
    const held = s.heldItems
        .get(p.id)
        .filter((i: any) => i.visible)
        .map((i: any) => i.texture.key),
      four = s.groundItems.size;
    const t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'house')),
      b = s.settlement.place('house', t.x, t.y);
    b.materials.wood = 1;
    p.inventory = [{ kind: 'axe', quantity: 1 }];
    s.syncHeldItems(p, 0);
    s.syncGroundItems();
    const delivered = s.groundItems.size;
    b.progress = 1;
    s.syncGroundItems();
    const incorporated = s.groundItems.size;
    return { five, four, held, delivered, incorporated };
  });
  expect(result).toEqual({
    five: 5,
    four: 4,
    held: ['held-wood', 'held-axe'],
    delivered: 5,
    incorporated: 4,
  });
});

test('před schováním do domu zůstanou oba předměty viditelně venku', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
    const p = structuredClone((window as any).prduch.people[0]);
    Object.assign(p, {
      x: 4,
      y: 3,
      path: [],
      inventory: [
        { kind: 'axe', quantity: 1 },
        { kind: 'wood', quantity: 1 },
      ],
    });
    const world = {
      objects: [],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 12 && y < 12 ? { x, y, terrain: 'grass' } : undefined,
    };
    const drops: any[] = [],
      sim = new Settlement(world, [p], new Set(), drops),
      house = sim.place('house', 4, 4);
    house.progress = 1;
    const entered = sim.enter(p, house);
    sim.update(0.1);
    return { entered, sheltered: p.sheltered === house.id, inventory: p.inventory, drops };
  });
  expect(result.entered).toBe(true);
  expect(result.sheltered).toBe(true);
  expect(result.inventory).toEqual([]);
  expect(result.drops).toEqual([
    {
      ownerId: 'settler-0',
      x: 4,
      y: 3,
      items: [
        { kind: 'axe', quantity: 1 },
        { kind: 'wood', quantity: 1 },
      ],
    },
  ]);
});

test('levé tlačítko prohlíží hromádku a pravé zadá nošení s vrácením nástroje', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    const t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y));
    s.deathSites.push({ ownerId: 'tree', x: t.x, y: t.y, items: [{ kind: 'wood', quantity: 5 }] });
    s.syncGroundItems();
    s.cameras.main.setZoom(1.5).centerOn((t.x - t.y) * 40, (t.x + t.y) * 20 - 1660);
  });
  await page.waitForTimeout(100);
  const point = await page.evaluate(() => {
    const s = (window as any).prduch,
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    for (const image of s.groundItems.values())
      for (let dy = -24; dy < 0; dy += 2)
        for (let dx = -16; dx < 16; dx += 2) {
          const x = c.width / 2 + (image.x + dx - c.scrollX - c.width / 2) * c.zoom,
            y = c.height / 2 + (image.y + dy - c.scrollY - c.height / 2) * c.zoom;
          if (s.pickDrop(x, y)?.index === 0 && !s.pickPerson(x, y))
            return { x: x + r.x, y: y + r.y };
        }
    throw Error('No exposed item pixel');
  });
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#ground-detail')).toContainText('Dřevo');
  await expect(page.locator('#ground-detail strong')).toHaveText('5');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.storages[0].items.axe--;
    s.people[0].inventory = [{ kind: 'axe', quantity: 1 }];
    s.selectPerson(s.people[0].id);
  });
  await page.mouse.click(point.x, point.y, { button: 'right' });
  const command = await page.evaluate(() => {
    const s = (window as any).prduch,
      p = s.people[0],
      job = s.settlement.jobs.get(p.id);
    return {
      selected: s.selectedPerson?.id,
      action: p.action,
      kind: job.kind,
      onlyTools: job.onlyTools,
    };
  });
  expect(command).toEqual({
    selected: 'settler-0',
    action: 'carry',
    kind: 'deposit',
    onlyTools: true,
  });
  await expect(page.locator('[data-action=carry]')).toHaveAttribute('aria-pressed', 'true');
});

test('luk z kovárny lze vyzvednout z karty postavy i pravým kliknutím', async ({ page }) => {
  await page.goto('/?mapa=2406&selmy=ne');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    const site = scene.world.tiles.find(
      ({ x, y }: { x: number; y: number }) =>
        scene.settlement.canPlace(x, y, 'smithy') &&
        [3, 4, 5].every(
          (offset) =>
            scene.world.tileAt(x + 1, y + offset)?.terrain === 'grass' &&
            !scene.blocked.has(`${x + 1},${y + offset}`),
        ),
    );
    scene.placeBuilding('smithy', site.x, site.y);
    const smithy = scene.settlement.buildings.at(-1);
    smithy.progress = 1;
    scene.settlement.update(0, false);
    scene.settlement.storages[0].items.bow = 0;
    const person = scene.people[0];
    Object.assign(person, {
      x: site.x + 1,
      y: site.y + 5,
      path: [],
      inventory: [],
      action: 'move',
    });
    scene.selectPerson(person.id);
  });
  const pickup = page.getByRole('button', { name: 'Vyzvednout luk' });
  await expect(pickup).toHaveCount(0);
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const smithy = scene.settlement.buildings.at(-1);
    const inputs = scene.settlement.storages.find((store: any) => store.id === smithy.id);
    for (let i = 0; i < 3; i++) {
      inputs.items = { rope: 1, wood: 2 };
      scene.settlement.queueProduction(smithy.id, 'bow');
      scene.settlement.update(15, false);
    }
    scene.syncGroundItems();
    const image = scene.groundItems.get('drop-2-bow-0');
    scene.cameras.main.setZoom(1.5).centerOn(image.x, image.y);
    scene.hooks.settlement(scene.settlement);
  });
  await expect(pickup).toBeEnabled();
  await pickup.click();
  expect(
    await page.evaluate(() => {
      const scene = (window as any).prduch;
      return {
        traveling: scene.selectedPerson.path.length > 0,
        items: scene.selectedPerson.inventory,
      };
    }),
  ).toEqual({ traveling: true, items: [] });

  const finishJob = () =>
    page.evaluate(() => {
      const scene = (window as any).prduch;
      const person = scene.selectedPerson;
      for (let i = 0; i < 200 && scene.settlement.jobs.has(person.id); i++) {
        scene.simulation.advancePerson(person, 0.1);
        scene.settlement.update(0.1, false);
      }
      scene.syncGroundItems();
      scene.notifyPeople();
      return {
        held: person.inventory,
        ground: scene.deathSites.map((drop: any) => drop.items.length),
      };
    });
  expect(await finishJob()).toEqual({ held: [{ kind: 'bow', quantity: 1 }], ground: [0, 1, 1] });

  const point = await page.evaluate(() => {
    const scene = (window as any).prduch;
    const camera = scene.cameras.main;
    const image = scene.groundItems.get('drop-2-bow-0');
    const canvas = scene.game.canvas.getBoundingClientRect();
    for (let dy = -24; dy < 0; dy++)
      for (let dx = -16; dx < 16; dx++) {
        const x =
          camera.width / 2 + (image.x + dx - camera.scrollX - camera.width / 2) * camera.zoom;
        const y =
          camera.height / 2 + (image.y + dy - camera.scrollY - camera.height / 2) * camera.zoom;
        if (scene.pickDrop(x, y)?.index === 2) return { x: x + canvas.x, y: y + canvas.y };
      }
    throw Error('Bow is not visible');
  });
  await page.mouse.move(point.x, point.y);
  await expect(page.locator('#hover-label strong')).toHaveText('Vyzvednout luk');
  await page.mouse.click(point.x, point.y, { button: 'right' });
  expect(await finishJob()).toEqual({ held: [{ kind: 'bow', quantity: 2 }], ground: [0, 1, 0] });
  await expect(pickup).toBeDisabled();
});

test('materiál ze skladu musí stavitel fyzicky donést a nikdy nepřekročí dva kusy', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler, inventoryCount } = await import('/src/settlers.ts' as string);
    const p = structuredClone((window as any).prduch.people[0]);
    Object.assign(p, {
      x: 8,
      y: 8,
      path: [],
      inventory: [{ kind: 'hammer', quantity: 1 }],
      action: 'build',
    });
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 16 && y < 16 ? { x, y, terrain: 'grass' } : undefined,
    };
    const sim = new Settlement(world, [p], new Set(['1,1']), []);
    sim.storages[0].items = { axe: 1, pickaxe: 1, wood: 2, stone: 1 };
    const house = sim.place('house', 10, 9);
    sim.targetBuilding(p, house);
    sim.update(0.1);
    const initial = structuredClone(house.materials),
      stockBefore = structuredClone(sim.stock);
    let max = 0,
      oneAtATime = true,
      physical = true;
    for (let i = 0; i < 2000 && house.progress < 1; i++) {
      const before = (house.materials.wood ?? 0) + (house.materials.stone ?? 0),
        x = p.x,
        y = p.y;
      sim.update(0.1);
      max = Math.max(max, inventoryCount(p));
      oneAtATime &&=
        p.inventory
          .filter((i: any) => i.kind !== 'hammer')
          .reduce((n: number, i: any) => n + i.quantity, 0) <= 1;
      if ((house.materials.wood ?? 0) + (house.materials.stone ?? 0) > before)
        physical &&=
          Math.hypot(x - Math.max(10, Math.min(x, 11)), y - Math.max(9, Math.min(y, 10))) <= 1.15;
      advanceSettler(p, 0.1);
    }
    return {
      initial,
      stockBefore,
      max,
      oneAtATime,
      physical,
      progress: house.progress,
      materials: house.materials,
      stock: sim.stock,
      inventory: p.inventory,
    };
  });
  expect(result.initial).toEqual({});
  expect(result.stockBefore.wood).toBe(2);
  expect(result.stockBefore.stone).toBe(1);
  expect(result.max).toBe(2);
  expect(result.oneAtATime).toBe(true);
  expect(result.physical).toBe(true);
  expect(result.progress).toBe(1);
  expect(result.materials).toEqual({ wood: 2, stone: 1 });
  expect(result.stock.wood).toBe(0);
  expect(result.stock.stone).toBe(0);
});

for (const full of [false, true])
  test(`nosič odloží nástroje ${full ? 'na zem' : 'do skladu'} a na stavbu nosí až dva kusy`, async ({
    page,
  }) => {
    await page.goto('/?mapa=2406');
    await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
    const result = await page.evaluate(async (full) => {
      const { Settlement } = await import('/src/settlement.ts' as string),
        { advanceSettler, inventoryCount } = await import('/src/settlers.ts' as string);
      const p = structuredClone((window as any).prduch.people[0]);
      Object.assign(p, {
        x: 2,
        y: 2,
        path: [],
        inventory: [
          { kind: 'axe', quantity: 1 },
          { kind: 'pickaxe', quantity: 1 },
        ],
      });
      const world = {
        objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 16 && y < 16 ? { x, y, terrain: 'grass' } : undefined,
      };
      const drops: any[] = [
        { ownerId: 'tree', x: 4, y: 2, items: [{ kind: 'wood', quantity: 5 }] },
        { ownerId: 'rock', x: 4, y: 3, items: [{ kind: 'stone', quantity: 1 }] },
      ];
      const sim = new Settlement(world, [p], new Set(['1,1']), drops);
      sim.storages[0].items = full ? { gold: 10 } : {};
      const house = sim.place('house', 8, 3);
      sim.setAction(p, 'carry');
      let max = 0,
        twoLogs = false,
        conserved = true;
      for (let i = 0; i < 1200; i++) {
        sim.update(0.1);
        max = Math.max(max, inventoryCount(p));
        twoLogs ||= p.inventory.some((i: any) => i.kind === 'wood' && i.quantity === 2);
        for (const [kind, total] of [
          ['wood', 5],
          ['stone', 1],
          ['axe', 1],
          ['pickaxe', 1],
        ] as const) {
          const n =
            (sim.stock[kind] ?? 0) +
            (house.materials[kind] ?? 0) +
            p.inventory
              .filter((i: any) => i.kind === kind)
              .reduce((n: number, i: any) => n + i.quantity, 0) +
            drops
              .flatMap((d) => d.items)
              .filter((i) => i.kind === kind)
              .reduce((n, i) => n + i.quantity, 0);
          conserved &&= n === total;
        }
        advanceSettler(p, 0.1);
      }
      return {
        max,
        twoLogs,
        conserved,
        materials: house.materials,
        stock: sim.stock,
        groundTools: drops
          .flatMap((d) => d.items)
          .filter((i) => ['axe', 'pickaxe'].includes(i.kind))
          .reduce((n, i) => n + i.quantity, 0),
      };
    }, full);
    expect(result.max).toBe(2);
    expect(result.twoLogs).toBe(true);
    expect(result.conserved).toBe(true);
    expect(result.materials).toEqual({ wood: 2, stone: 1 });
    if (full) {
      expect(result.groundTools).toBe(2);
      expect(result.stock.gold).toBe(10);
    } else {
      expect(result.groundTools).toBe(0);
      expect(result.stock.axe).toBe(1);
      expect(result.stock.pickaxe).toBe(1);
    }
  });
