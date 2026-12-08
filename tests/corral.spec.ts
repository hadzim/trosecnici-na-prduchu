import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});
test('larger spirals require a full shared side and cannot bridge a gap', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { corralConnected } = await import('/src/corral-layout.ts' as string);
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
      b = sim.place('stable', 15, 15);
    b.progress = 1;
    sim.storages[0].items.wood = 30;
    // Both ends of the smallest spiral are obstructed; the next ring is free.
    blocked.add('18,13');
    blocked.add('18,17');
    const initial = new Set(b.corral.map((c: any) => `${c.x},${c.y}`));
    const expanded = sim.expandCorral(b.id),
      block = b.corral.slice(-4),
      connected = corralConnected(block, initial);
    // Leave plenty of free land, but obstruct all full-side neighbours of the pen.
    const occupied = new Set(b.corral.map((c: any) => `${c.x},${c.y}`));
    for (const c of b.corral)
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const key = `${c.x + dx},${c.y + dy}`;
        if (!occupied.has(key)) blocked.add(key);
      }
    const wood = sim.stock.wood,
      denied = !sim.canExpandCorral(b) && !sim.expandCorral(b.id);
    const square = (x: number, y: number) => [
      { x, y },
      { x: x + 1, y },
      { x, y: y + 1 },
      { x: x + 1, y: y + 1 },
    ];
    return {
      expanded,
      block,
      connected,
      wood: sim.stock.wood,
      unchanged: sim.stock.wood === wood,
      denied,
      corner: corralConnected(square(20, 17), initial),
      partial: corralConnected(square(20, 16), initial),
      full: corralConnected(square(20, 15), initial),
    };
  });
  expect(r.expanded).toBe(true);
  expect(r.block).toEqual([
    { x: 20, y: 15 },
    { x: 20, y: 16 },
    { x: 21, y: 15 },
    { x: 21, y: 16 },
  ]);
  expect(r.connected).toBe(true);
  expect(r.corner).toBe(false);
  expect(r.partial).toBe(false);
  expect(r.full).toBe(true);
  expect(r.denied).toBe(true);
  expect(r.unchanged).toBe(true);
  expect(r.wood).toBe(27);
});
test('corral grows around the barn and switches fronts only when necessary', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { corralSpiral } = await import('/src/corral-layout.ts' as string);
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
      b = sim.place('stable', 15, 15);
    b.progress = 1;
    sim.storages[0].items.wood = 100;
    const clockwise = [...corralSpiral(15, 15, 1, 2)],
      counter = [...corralSpiral(15, 15, -1, 2)];
    for (let i = 1; i < clockwise.length && i < 12; i++) {
      if (!sim.expandCorral(b.id)) throw new Error('Spiral expansion failed');
      if (JSON.stringify(b.corral.slice(-4)) !== JSON.stringify(clockwise[i]))
        throw new Error('Unexpected spiral block');
    }
    const wraps =
      b.corral.some((c: any) => c.x < 15) &&
      b.corral.some((c: any) => c.y < 15) &&
      b.corral.some((c: any) => c.y > 16);
    const other = new Settlement(world, [], new Set(['0,0']), []),
      s = other.place('stable', 15, 15);
    s.progress = 1;
    other.storages[0].items.wood = 12;
    const obstacle = clockwise[1][0];
    world.objects.push({
      id: 'tree',
      kind: 'oak',
      category: 'trees',
      ...obstacle,
      variant: 0,
    } as any);
    const switched = other.expandCorral(s.id),
      actual = s.corral.slice(-4);
    const nextReverse = counter[2][0];
    other.blocked.add(`${nextReverse.x},${nextReverse.y}`);
    for (const key of ['20,13', '20,15', '18,11']) other.blocked.add(key);
    const wood = other.stock.wood,
      denied = !other.canExpandCorral(s) && !other.expandCorral(s.id),
      unchanged = other.stock.wood === wood;
    other.blocked.delete(`${nextReverse.x},${nextReverse.y}`);
    return {
      wraps,
      unique: new Set(b.corral.map((c: any) => `${c.x},${c.y}`)).size === b.corral.length,
      switched,
      actual,
      expected: counter[1],
      denied,
      unchanged,
      recovered: other.canExpandCorral(s) && other.expandCorral(s.id),
    };
  });
  expect(r.wraps).toBe(true);
  expect(r.unique).toBe(true);
  expect(r.switched).toBe(true);
  expect(r.actual).toEqual(r.expected);
  expect(r.denied).toBe(true);
  expect(r.unchanged).toBe(true);
  expect(r.recovered).toBe(true);
});
test('stable footprint, full expansion blocks, water and perimeter match the available area', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement, footprint, demolitionRefund } = await import(
        '/src/settlement.ts' as string
      ),
      { corralCapacity, corralBlock, corralFenceEdges, wateringCells } = await import(
        '/src/corral-layout.ts' as string
      );
    const tiles = Array.from({ length: 600 }, (_, i) => ({
        x: i % 30,
        y: Math.floor(i / 30),
        terrain: 'grass',
        variant: 0,
      })),
      world = {
        seed: 1,
        objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
        tiles,
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 30 && y < 20 ? tiles[y * 30 + x] : undefined,
      },
      blocked = new Set(['0,0']),
      sim = new Settlement(world, [], blocked, []),
      b = sim.place('stable', 2, 2);
    b.progress = 1;
    sim.storages[0].items.wood = 9;
    const start = {
      footprint: footprint('stable', 2, 2).length,
      area: b.corral.length,
      capacity: corralCapacity(b),
      edges: corralFenceEdges(b.corral).length,
    };
    const next = corralBlock(2, 2, 4);
    blocked.add(`${next[3].x},${next[3].y}`);
    blocked.add('5,0');
    blocked.add('7,2');
    const refused = sim.expandCorral(b.id),
      wood = sim.stock.wood;
    blocked.delete(`${next[3].x},${next[3].y}`);
    blocked.delete('5,0');
    blocked.delete('7,2');
    const expanded = sim.expandCorral(b.id),
      context = sim.corralSimulation(b);
    context.sync();
    const water = context.world.tiles.filter((t: any) => t.terrain === 'shallows');
    const after = {
      area: b.corral.length,
      capacity: corralCapacity(b),
      edges: corralFenceEdges(b.corral).length,
      blocked: next.every((c: any) => blocked.has(`${c.x},${c.y}`)),
      water: water.map((t: any) => ({ x: t.x, y: t.y })),
      grass: context.world.tiles.filter((t: any) => t.terrain === 'grass').length,
      refund: demolitionRefund(b),
    };
    const cells = [...footprint('stable', 2, 2), ...b.corral];
    sim.demolish(b.id);
    return {
      start,
      refused,
      wood,
      expanded,
      after,
      expectedWater: wateringCells(b),
      cleared: cells.every((c: any) => !blocked.has(`${c.x},${c.y}`)),
    };
  });
  expect(r.start).toEqual({ footprint: 10, area: 4, capacity: 1, edges: 8 });
  expect(r.refused).toBe(false);
  expect(r.wood).toBe(9);
  expect(r.expanded).toBe(true);
  expect(r.after).toEqual({
    area: 8,
    capacity: 2,
    edges: 12,
    blocked: true,
    water: r.expectedWater,
    grass: 6,
    refund: [
      { kind: 'wood', quantity: 4 },
      { kind: 'stone', quantity: 2 },
    ],
  });
  expect(r.cleared).toBe(true);
});
test('enclosed sheep, horses and donkeys walk, graze and drink using wild animal rules', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { animalTraits } = await import('/src/animal-rules.ts' as string),
      { JUVENILE } = await import('/src/game-time.ts' as string);
    return ['sheep', 'horse', 'donkey'].map((kind) => {
      const tiles = Array.from({ length: 600 }, (_, i) => ({
          x: i % 30,
          y: Math.floor(i / 30),
          terrain: 'grass',
          variant: 0,
        })),
        world = {
          seed: 1,
          tiles,
          objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
          tileAt: (x: number, y: number) =>
            x >= 0 && y >= 0 && x < 30 && y < 20 ? tiles[y * 30 + x] : undefined,
        },
        sim = new Settlement(world, [], new Set(['0,0']), []),
        b = sim.place('stable', 2, 2);
      b.progress = 1;
      sim.storages[0].items.wood = 6;
      sim.expandCorral(b.id);
      sim.expandCorral(b.id);
      b.animals = [
        {
          id: kind,
          kind,
          sex: 'female',
          age: JUVENILE,
          health: animalTraits(kind).maxHealth,
          x: 10,
          y: 2,
          hunger: 0,
          thirst: 95,
          breedingCooldown: 999,
        },
      ];
      const context = sim.corralSimulation(b),
        a = context.sync()[0],
        states = new Set<string>(),
        positions = new Set<string>();
      let escaped = false,
        drank = false,
        grazed = false;
      for (let i = 0; i < 600; i++) {
        sim.update(0.1);
        states.add(a.state);
        positions.add(`${a.object.x.toFixed(1)},${a.object.y.toFixed(1)}`);
        escaped ||= !context.world.tileAt(Math.round(a.object.x), Math.round(a.object.y));
        drank ||= a.state === 'drinking' && a.thirst < 60;
      }
      a.hunger = 95;
      a.think = 0;
      a.path = [];
      for (let i = 0; i < 100; i++) {
        sim.update(0.1);
        grazed ||= a.state === 'grazing' && a.hunger < 80;
      }
      return {
        kind,
        drank,
        grazed,
        escaped,
        moved: positions.size > 8,
        worldCount: context.world.objects.length,
        states: [...states],
      };
    });
  });
  for (const r of result) {
    expect(r.drank, JSON.stringify(r)).toBe(true);
    expect(r.grazed).toBe(true);
    expect(r.escaped).toBe(false);
    expect(r.moved).toBe(true);
    expect(r.worldCount).toBe(1);
  }
});
test('predators cannot enter the enclosure even when hunting across it', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const tiles = Array.from({ length: 600 }, (_, i) => ({
        x: i % 30,
        y: Math.floor(i / 30),
        terrain: 'grass',
        variant: 0,
      })),
      world = {
        seed: 1,
        tiles,
        objects: [
          { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 },
        ] as any[],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 30 && y < 20 ? tiles[y * 30 + x] : undefined,
      },
      blocked = new Set(['0,0']),
      settlement = new Settlement(world, [], blocked, []),
      b = settlement.place('stable', 2, 2);
    b.progress = 1;
    settlement.storages[0].items.wood = 3;
    settlement.expandCorral(b.id);
    world.objects.push(
      { id: 'wolf', kind: 'wolf', category: 'predators', x: 1, y: 3, variant: 0 },
      ...Array.from({ length: 5 }, (_, i) => ({
        id: 'deer' + i,
        kind: 'deer',
        category: 'animals',
        x: 11 + i,
        y: 3,
        variant: 0,
      })),
    );
    const sim = new WildlifeSimulation(world, [], blocked, undefined, { immigration: false }),
      wolf = sim.agents[0],
      cells = new Set(b.corral.map((c: any) => `${c.x},${c.y}`));
    wolf.hunger = 80;
    let entered = false,
      moved = false;
    for (let i = 0; i < 600; i++) {
      sim.update(0.1);
      entered ||= cells.has(`${Math.round(wolf.object.x)},${Math.round(wolf.object.y)}`);
      moved ||= Math.hypot(wolf.object.x - 1, wolf.object.y - 3) > 1;
    }
    return { entered, moved };
  });
  expect(r).toEqual({ entered: false, moved: true });
});

test('all species share capacity and pregnancies reserve the final free space', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { corralCapacity } = await import('/src/corral-layout.ts' as string),
      { JUVENILE } = await import('/src/game-time.ts' as string),
      { animalTraits } = await import('/src/animal-rules.ts' as string);
    const tiles = Array.from({ length: 600 }, (_, i) => ({
        x: i % 30,
        y: Math.floor(i / 30),
        terrain: 'grass',
        variant: 0,
      })),
      world = {
        seed: 1,
        tiles,
        objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 30 && y < 20 ? tiles[y * 30 + x] : undefined,
      },
      sim = new Settlement(world, [], new Set(['0,0']), []),
      b = sim.place('stable', 2, 2);
    b.progress = 1;
    sim.storages[0].items.wood = 12;
    for (let i = 0; i < 3; i++) sim.expandCorral(b.id);
    b.animals = ['sheep', 'sheep', 'horse', 'horse'].map((kind, i) => ({
      id: kind + i,
      kind,
      sex: i % 2 ? 'female' : 'male',
      age: JUVENILE,
      health: animalTraits(kind).maxHealth,
      x: 6,
      y: 2 + (i % 2),
      hunger: 0,
      thirst: 0,
      fear: 0,
      fatigue: 0,
      pregnancy: null,
      breedingCooldown: 0,
    }));
    sim.update(0.1);
    const full = b.animals.some((a: any) => a.pregnancy != null);
    sim.expandCorral(b.id);
    sim.update(0.1);
    const pregnant = b.animals.filter((a: any) => a.pregnancy != null).length,
      reserved = sim.captureStable({ x: 1, y: 1 }) === undefined;
    for (let i = 0; i < 4000; i++) sim.update(0.1);
    return {
      full,
      pregnant,
      reserved,
      count: b.animals.length,
      capacity: corralCapacity(b),
      ids: b.animals.map((a: any) => a.id),
      remaining: b.animals.filter((a: any) => a.pregnancy != null).length,
    };
  });
  expect(r.full).toBe(false);
  expect(r.pregnant).toBe(1);
  expect(r.reserved).toBe(true);
  expect(r.count).toBe(5);
  expect(r.capacity).toBe(5);
  expect(r.remaining).toBe(0);
  expect(new Set(r.ids).size).toBe(5);
  expect(r.ids.some((id: string) => id.startsWith('building-0-young-'))).toBe(true);
});
