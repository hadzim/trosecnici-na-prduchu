import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
  });
});

for (const kind of ['iron', 'coal', 'gold'])
  test(`${kind}: jeden delší cyklus získá jediný kus, po desátém zbude skála`, async ({ page }) => {
    const r = await page.evaluate(async (kind) => {
      const { Settlement } = await import('/src/settlement.ts' as string),
        { MINERAL_MINING_SECONDS } = await import('/src/minerals.ts' as string);
      const p = {
        ...(window as any).prduch.people[2],
        x: 2,
        y: 2,
        inventory: [{ kind: 'pickaxe', quantity: 1 }],
        equipment: [],
        path: [],
        action: 'mine',
      };
      const ore = { id: 'ore', kind, category: 'minerals', variant: 0, x: 3, y: 2, ore: 10 };
      const world = {
        objects: [
          { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 },
          ore,
        ],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 8 && y < 8 ? { x, y, terrain: 'grass' } : undefined,
      };
      const drops: any[] = [],
        blocked = new Set(['3,2']),
        sim = new Settlement(world, [p], blocked, drops);
      const cycle = (seconds: number) => {
        sim.jobs.set(p.id, { kind: 'resource', target: 'ore', working: false, progress: 0 });
        for (let i = 0; i < seconds * 10; i++) sim.update(0.1);
      };
      const minedTotal = () =>
        [
          ...drops.flatMap((d) => d.items),
          ...p.inventory,
          ...sim.storages.flatMap((s: { items: Record<string, number> }) =>
            Object.entries(s.items).map(([kind, quantity]) => ({ kind, quantity })),
          ),
        ]
          .filter((item) => item.kind === kind)
          .reduce((n, item) => n + item.quantity, 0);
      cycle(8);
      const early = { remaining: ore.ore, drops: drops.length };
      cycle(MINERAL_MINING_SECONDS + 0.1);
      const first = {
        remaining: ore.ore,
        total: minedTotal(),
      };
      for (let i = 0; i < 9; i++) {
        for (const item of [...p.inventory])
          if (item.kind !== 'pickaxe')
            for (let n = 0; n < item.quantity; n++) sim.dropHeld(p, item.kind);
        p.path = [];
        cycle(MINERAL_MINING_SECONDS + 0.1);
      }
      const final = {
        remaining: ore.ore,
        kind: ore.kind,
        category: ore.category,
        exists: world.objects.includes(ore),
        blocked: blocked.has('3,2'),
        total: minedTotal(),
      };
      sim.update(600);
      return { early, first, final, after: ore.ore, seconds: MINERAL_MINING_SECONDS };
    }, kind);
    expect(r.seconds).toBeGreaterThan(8);
    expect(r.early).toEqual({ remaining: 10, drops: 0 });
    expect(r.first).toEqual({ remaining: 9, total: 1 });
    expect(r.final).toEqual({
      remaining: 0,
      kind: 'stone',
      category: 'rocks',
      exists: true,
      blocked: true,
      total: 10,
    });
    expect(r.after).toBe(0);
  });

test('zásoba mění tečky i panel, vyčerpaná skála má běžnou kamennou texturu', async ({ page }) => {
  const id = await page.evaluate(() => {
    const s = (window as any).prduch,
      o = s.world.objects.find((o: any) => o.category === 'minerals');
    s.selectObject(o);
    return o.id;
  });
  await expect(page.locator('#ore-count')).toContainText('10 / 10');
  const r = await page.evaluate(async (id) => {
    const { extractMineral } = await import('/src/minerals.ts' as string);
    const s = (window as any).prduch,
      o = s.world.objects.find((o: any) => o.id === id);
    const refresh = () => {
      s.syncBerryArt?.();
      s.syncMineralArt?.();
      s.hooks.activity(null);
    };
    extractMineral(o);
    refresh();
    const first = s.sprites.get(id).texture.key;
    const keys = [];
    for (let n = 0; n < 9; n++) {
      extractMineral(o);
      refresh();
      keys.push(s.sprites.get(id).texture.key);
    }
    return { first, keys, kind: o.kind, variant: o.variant };
  }, id);
  expect(r.first).toMatch(/mineral-.*-9$/);
  expect(new Set(r.keys).size).toBe(9);
  expect(r.keys.at(-1)).toBe(`stone-${r.variant}`);
  await expect(page.locator('#ore-count')).toHaveCount(0);
  await expect(page.locator('#object-detail h2')).toContainText('Kamenný výchoz');
});
