import { test, expect } from '@playwright/test';
test('celý půdorys pevninské stavby musí být na trávě, ale po písku lze dál chodit', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement, COSTS, footprint } = await import('/src/settlement.ts' as string),
      { buildable, walkable } = await import('/src/settlers.ts' as string);
    const p = {
      ...(window as any).prduch.people[2],
      x: 99,
      y: 99,
      path: [],
      inventory: [],
      equipment: [],
    };
    const tiles = Array.from({ length: 100 }, (_, i) => ({
      x: i % 10,
      y: Math.floor(i / 10),
      terrain: 'grass',
    }));
    const world = {
      objects: [],
      tiles,
      tileAt: (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y),
    };
    // Include buildings exclusive to the expedition in this terrain check.
    const { Campaign } = await import('/src/campaign.ts' as string);
    const sim = new Settlement(world, [p], new Set(), [], new Campaign(0, 6)),
      issues: string[] = [];
    for (const kind of Object.keys(COSTS).filter((kind) => kind !== 'harbor')) {
      const last = footprint(kind, 2, 2).at(-1),
        tile = world.tileAt(last.x, last.y)!;
      if (!sim.canPlace(2, 2, kind)) issues.push(kind + ': rejects grass');
      for (const terrain of ['sand', 'shallows', 'pond', 'sea']) {
        tile.terrain = terrain;
        if (
          sim.canPlace(2, 2, kind) ||
          sim.place(kind, 2, 2) !== null ||
          sim.placementCells(kind, 2, 2).every((c: any) => c.valid) ||
          buildable(world, new Set(), last)
        )
          issues.push(kind + ': accepts ' + terrain);
      }
      tile.terrain = 'grass';
    }
    tiles[0].terrain = 'sand';
    const sand = walkable(world, new Set(), tiles[0]);
    return { issues, sand, buildings: sim.buildings.length };
  });
  expect(result).toEqual({ issues: [], sand: true, buildings: 0 });
});
