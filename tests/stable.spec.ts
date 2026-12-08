import { test, expect } from '@playwright/test';

test('stáj stojí 6 dřev a 5 kamenů, ohrada roste o 3 dřeva a ovce se chytají lanem', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const result = await page.evaluate(async () => {
    const { Settlement, footprint, stableBase, corralCell, demolitionRefund } = await import(
      '/src/settlement.ts' as string
    );
    const { advanceSettler } = await import('/src/settlers.ts' as string);
    const person = structuredClone((window as any).prduch.people[0]);
    Object.assign(person, { x: 4, y: 5, path: [], inventory: [], action: 'catch' });
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
      variant: 0,
    }));
    const objects: any[] = [
      { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
      { id: 'sheep-1', kind: 'sheep', category: 'animals', x: 5, y: 5, variant: 0 },
      { id: 'sheep-2', kind: 'sheep', category: 'animals', x: 7, y: 5, variant: 0 },
      { id: 'sheep-3', kind: 'sheep', category: 'animals', x: 9, y: 5, variant: 0 },
    ];
    const world = {
      seed: 1,
      objects,
      tiles,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
    };
    const blocked = new Set(['1,1']),
      sim = new Settlement(world, [person], blocked, []);
    const stable = sim.place('stable', 10, 3)!;
    stable.progress = 1;
    const runUntil = (predicate: () => boolean, seconds: number) => {
      for (let i = 0; i < seconds * 10 && !predicate(); i++) {
        sim.update(0.1);
        advanceSettler(person, 0.1);
      }
    };
    const footprintCells = footprint('stable', 10, 3);
    const placementCells = sim.placementCells('stable', 11, 6);
    const corralStart = stable.corral?.length ?? 0;
    sim.target(
      person,
      world.objects.find((o: any) => o.id === 'sheep-1')!,
    );
    runUntil(() => (stable.animals?.length ?? 0) >= 1, 40);
    const first = {
      animals: stable.animals?.map((a: any) => a.id) ?? [],
      world: world.objects.map((o: any) => o.id),
      rope: person.inventory.some((i: any) => i.kind === 'rope'),
    };
    runUntil(() => (stable.animals?.length ?? 0) >= 2, 40);
    const second = stable.animals?.length ?? 0;
    for (let i = 0; i < 20; i++) {
      sim.update(0.1);
      advanceSettler(person, 0.1);
    }
    const full = { animals: stable.animals?.length ?? 0, status: person.workStatus };
    sim.storages[0].items.wood = 6;
    const expandable = sim.canExpandCorral(stable);
    const expanded = sim.expandCorral(stable.id);
    const nextCell = corralCell(10, 3, corralStart);
    const afterExpand = {
      corral: stable.corral?.length ?? 0,
      blocked: blocked.has(`${nextCell.x},${nextCell.y}`),
      wood: sim.stock.wood ?? 0,
    };
    sim.expandCorral(stable.id);
    runUntil(() => (stable.animals?.length ?? 0) >= 3, 40);
    const third = stable.animals?.length ?? 0;
    const refund = demolitionRefund(stable);
    const cells = [...footprint('stable', 10, 3), ...stable.corral];
    sim.demolish(stable.id);
    return {
      footprint: footprintCells.length,
      placement: placementCells.length,
      corralStart,
      first,
      second,
      full,
      expandable,
      expanded,
      afterExpand,
      third,
      refund,
      released: sim.released.map((o: any) => o.id).sort(),
      unblocked: [...cells, nextCell].every((c) => !blocked.has(`${c.x},${c.y}`)),
    };
  });
  expect(result.footprint).toBe(10);
  expect(result.placement).toBe(10);
  expect(result.corralStart).toBe(4);
  expect(result.first).toEqual({
    animals: ['sheep-1'],
    world: ['wreck', 'sheep-2', 'sheep-3'],
    rope: true,
  });
  expect(result.second).toBe(1);
  expect(result.full.animals).toBe(1);
  expect(result.full.status).toContain('ohradu');
  expect(result.expandable).toBe(true);
  expect(result.expanded).toBe(true);
  expect(result.afterExpand).toEqual({ corral: 8, blocked: true, wood: 3 });
  expect(result.third).toBe(3);
  expect(result.refund).toEqual([
    { kind: 'wood', quantity: 6 },
    { kind: 'stone', quantity: 2 },
  ]);
  expect(result.released).toEqual(['sheep-1', 'sheep-2', 'sheep-3']);
  expect(result.unblocked).toBe(true);
});

test('vrak pojme lano, panel stáje nabízí zvětšení ohrady a zvířata se po zbourání vrátí do divočiny', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const placed = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.settlement.storages[0].items.wood = 12;
    const tile = s.world.tiles.find(
      (t: any) =>
        s.settlement.canPlace(t.x, t.y, 'stable') && s.settlement.canPlace(t.x + 5, t.y, 'house'),
    );
    s.placeBuilding('stable', tile.x, tile.y);
    const b = s.settlement.buildings.find((b: any) => b.kind === 'stable')!;
    b.progress = 1;
    b.animals = [{ id: 'sheep-in-pen', kind: 'sheep', sex: 'female', age: 360, health: 40 }];
    s.drawSettlement();
    const agent = s.settlement.corralSimulation(b).sync()[0];
    agent.hunger = 0;
    agent.thirst = 0;
    agent.think = 0;
    let animated = false,
      preserved = false;
    for (let i = 0; i < 30; i++) {
      s.settlement.update(0.1);
      s.syncStableAnimals(0.1);
      const frame = String(s.stableAnimals.get('sheep-in-pen').frame.name);
      if (frame.includes('walk')) {
        animated = true;
        s.drawSettlement();
        preserved = String(s.stableAnimals.get('sheep-in-pen').frame.name) === frame;
        break;
      }
    }
    s.inspectBuilding(b);
    return {
      animated,
      preserved,
      id: b.id,
      corral: b.corral.length,
      capacity: s.settlement.storages[0].capacity,
      rope: s.settlement.storages[0].items.rope,
      blocked: s.blocked.has(`${b.corral[0].x},${b.corral[0].y}`),
      sprite: s.stableAnimals.has('sheep-in-pen'),
    };
  });
  expect(placed.animated && placed.preserved).toBe(true);
  expect(placed.capacity).toBe(10);
  expect(placed.rope).toBe(2);
  expect(placed.corral).toBe(4);
  expect(placed.blocked).toBe(true);
  expect(placed.sprite).toBe(true);
  await expect(page.locator('#building-detail')).toContainText('Ohrada');
  await expect(page.locator('#building-detail')).toContainText('Obsazeno 1 / 1');
  await expect(page.locator('#building-detail')).toContainText('Ovečka');
  await expect(page.locator('#building-detail')).toContainText('hlad');
  await expect(page.locator('#building-detail')).toContainText('žízeň');
  await page.locator('#expand-corral').click();
  await expect(page.locator('#building-detail')).toContainText('Obsazeno 1 / 2');
  const expanded = await page.evaluate(() => {
    const s = (window as any).prduch,
      b = s.settlement.buildings.find((b: any) => b.kind === 'stable')!;
    return {
      corral: b.corral.length,
      wood: s.settlement.stock.wood ?? 0,
      blocked: s.blocked.has(`${b.corral[2].x},${b.corral[2].y}`),
    };
  });
  expect(expanded).toEqual({ corral: 8, wood: 9, blocked: true });
  await page.locator('#build-menu-button').click();
  await expect(page.locator('#build-menu')).toContainText('Stáj');
  await expect(page.locator('#build-menu')).toContainText('3 × 2 + 2 × 2');
  await expect(page.locator('[data-build-kind=stable] .build-cost')).toHaveAttribute(
    'aria-label',
    '6 dřeva, 5 kamenů',
  );
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.inspectBuilding(s.settlement.buildings.find((b: any) => b.kind === 'stable')!);
  });
  await page.locator('#demolish-building').click();
  await expect
    .poll(async () =>
      page.evaluate(() =>
        (window as any).prduch.wildlife.agents.some((a: any) => a.object.id === 'sheep-in-pen'),
      ),
    )
    .toBe(true);
  expect(await page.evaluate(() => (window as any).prduch.stableAnimals.has('sheep-in-pen'))).toBe(
    false,
  );
});

test('zvířata v ohradě jsou krmená, stárnou a množí se jen do volné kapacity', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
      variant: 0,
    }));
    const world = {
      seed: 1,
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
      tiles,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
    };
    const sim = new Settlement(world, [], new Set(['0,0']), []);
    const stable = sim.place('stable', 2, 2)!;
    stable.progress = 1;
    sim.storages[0].items.wood = 3;
    sim.expandCorral(stable.id);
    const adult = (id: string, sex: 'male' | 'female') => ({
      id,
      kind: 'sheep',
      sex,
      age: 360,
      health: 40,
      hunger: 10,
      thirst: 10,
      fear: 0,
      fatigue: 0,
      pregnancy: null,
      breedingCooldown: 0,
    });
    stable.animals = [adult('ram', 'male'), adult('ewe', 'female')];
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) sim.update(0.1);
    };
    run(190);
    const full = {
      count: stable.animals.length,
      pregnant: stable.animals.some((a: any) => a.pregnancy != null),
    };
    sim.storages[0].items.wood = 3;
    const expanded = sim.expandCorral(stable.id);
    run(190);
    return {
      full,
      expanded,
      capacity: Math.floor(stable.corral.length / 4),
      count: stable.animals.length,
      motherPregnant: stable.animals.find((a: any) => a.id === 'ewe')?.pregnancy,
      hungry: stable.animals.some((a: any) => (a.hunger ?? 0) > 60),
      thirsty: stable.animals.some((a: any) => (a.thirst ?? 0) > 60),
      ages: stable.animals.map((a: any) => Math.round(a.age)),
      named: stable.animals.map((a: any) => a.id),
    };
  });
  expect(result.full).toEqual({ count: 2, pregnant: false });
  expect(result.expanded).toBe(true);
  expect(result.capacity).toBe(3);
  expect(result.count).toBe(3);
  expect(result.motherPregnant).toBeNull();
  expect(result.hungry).toBe(false);
  expect(result.thirsty).toBe(false);
  expect(result.ages.every((age: number) => age >= 0)).toBe(true);
  expect(result.named.some((id: string) => id.includes('-young-'))).toBe(true);
});

test('ovce odvedená z mapy přestane být součástí divočiny', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const result = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    const id = s.wildlife.agents.find((a: any) => a.object.kind === 'sheep').object.id;
    const before = s.wildlife.agents.some((a: any) => a.object.id === id);
    s.world.objects = s.world.objects.filter((o: any) => o.id !== id);
    s.wildlife.update(0.1);
    return {
      id,
      before,
      after: s.wildlife.agents.some((a: any) => a.object.id === id),
      onMap: s.world.objects.some((o: any) => o.id === id),
    };
  });
  expect(result.id).toContain('sheep');
  expect(result.before).toBe(true);
  expect(result.after).toBe(false);
  expect(result.onMap).toBe(false);
});
