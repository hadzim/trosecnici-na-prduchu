import { test, expect } from '@playwright/test';

test('stavitel čeká na kladivo a po vyzvednutí dostaví zvolenou parcelu', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string);
    const p = structuredClone((window as any).prduch.people[0]);
    Object.assign(p, { x: 2, y: 2, path: [], inventory: [], action: 'build' });
    const tiles = Array.from({ length: 144 }, (_, i) => ({
      x: i % 12,
      y: Math.floor(i / 12),
      terrain: 'grass',
      variant: 0,
    }));
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 2, y: 1, variant: 0 }],
      tiles,
      tileAt: (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y),
    };
    const sim = new Settlement(world, [p], new Set(['2,1']), []);
    sim.storages[0].capacity = 50;
    sim.storages[0].items = { wood: 4, stone: 2 };
    const near = sim.place('house', 4, 3),
      chosen = sim.place('house', 8, 6);
    sim.targetBuilding(p, chosen);
    const run = (steps: number) => {
      for (let i = 0; i < steps; i++) {
        sim.update(0.1);
        advanceSettler(p, 0.1);
      }
    };
    run(100);
    const waiting = { progress: chosen.progress, status: p.workStatus };
    sim.storages[0].items.hammer = 1;
    let active = false,
      toolSeen = false;
    for (let i = 0; i < 2000 && chosen.progress < 1; i++) {
      run(1);
      toolSeen ||= p.inventory.some((i: any) => i.kind === 'hammer');
      active ||= !!sim.jobs.get(p.id)?.working;
    }
    return {
      waiting,
      progress: chosen.progress,
      near: near.progress,
      active,
      toolSeen,
      hammerCount:
        (sim.stock.hammer ?? 0) +
        p.inventory
          .filter((i: any) => i.kind === 'hammer')
          .reduce((n: number, i: any) => n + i.quantity, 0),
    };
  });
  expect(result.waiting.progress).toBe(0);
  expect(result.waiting.status).toContain('kladivo');
  expect(result.progress).toBe(1);
  expect(result.near).toBe(0);
  expect(result.active).toBe(true);
  expect(result.toolSeen).toBe(true);
  expect(result.hammerCount).toBe(1);
});

test('nástroje se při práci pohybují a každý nesený kus má vlastní obrázek', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(() => {
    const s = (window as any).prduch,
      p = s.people[0];
    s.scene.pause();
    const issues: string[] = [];
    for (const [action, tool] of [
      ['chop', 'axe'],
      ['mine', 'pickaxe'],
      ['build', 'hammer'],
    ]) {
      p.action = action;
      p.inventory = [{ kind: tool, quantity: 1 }];
      p.path = [];
      s.settlement.jobs.set(p.id, {
        kind: action === 'build' ? 'build' : 'resource',
        target: 'test',
        working: true,
      });
      const angles = [0, 150, 300, 450].map((time) => {
        s.syncHeldItems(p, time);
        return s.heldItems.get(p.id).find((i: any) => i.visible).rotation;
      });
      if (new Set(angles).size !== 4) issues.push('missing swing ' + tool);
      s.settlement.jobs.get(p.id).working = false;
      s.syncHeldItems(p, 500);
      if (s.heldItems.get(p.id).find((i: any) => i.visible).rotation !== 0)
        issues.push('swing while idle ' + tool);
    }
    const visible = () =>
      s.heldItems
        .get(p.id)
        .filter((i: any) => i.visible)
        .map((i: any) => i.texture.key);
    p.inventory = [
      { kind: 'axe', quantity: 1 },
      { kind: 'wood', quantity: 1 },
    ];
    s.syncHeldItems(p, 0);
    const mixed = visible();
    p.inventory = [{ kind: 'wood', quantity: 2 }];
    s.syncHeldItems(p, 0);
    const twoLogs = visible();
    p.inventory = [];
    s.syncHeldItems(p, 0);
    const unloaded = visible();
    return { issues, mixed, twoLogs, unloaded };
  });
  expect(result.issues).toEqual([]);
  expect(result.mixed).toEqual(['held-wood', 'held-axe']);
  expect(result.twoLogs).toEqual(['held-wood', 'held-wood']);
  expect(result.unloaded).toEqual([]);
});
