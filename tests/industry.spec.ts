import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
  });
});

test('slévárna spotřebuje rudu a uhlí a ocel i zbraně vznikají fyzicky na zemi', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { RECIPES } = await import('/src/production.ts' as string);
    const s = (window as any).prduch,
      sim = s.settlement;
    const factories = ['foundry', 'toolshop', 'smithy'].map((kind, i) => ({
      id: kind,
      kind,
      x: 10 + i * 5,
      y: 10,
      progress: 1,
      materials: {},
    }));
    sim.buildings.push(...factories);
    sim.update(0);
    const foundry = sim.storages.find((s: any) => s.id === 'foundry');
    foundry.items = { iron: 1, coal: 1 };
    sim.update(1);
    const idle = { ...foundry.items };
    sim.queueProduction('foundry', 'steel');
    const started = { ...foundry.items };
    sim.update(RECIPES.steel.seconds);
    const steel = s.deathSites
      .flatMap((d: any) => d.items)
      .filter((i: any) => i.kind === 'steel')
      .reduce((n: number, i: any) => n + i.quantity, 0);
    const tool = sim.storages.find((s: any) => s.id === 'toolshop');
    tool.items = { wood: 1, steel: 1 };
    const queued = sim.queueProduction('toolshop', 'axe'),
      double = sim.queueProduction('toolshop', 'axe');
    sim.update(RECIPES.axe.seconds);
    const smith = sim.storages.find((s: any) => s.id === 'smithy');
    smith.items = { steel: 3, rope: 1 };
    const armor = sim.queueProduction('smithy', 'armor');
    sim.update(RECIPES.armor.seconds);
    return {
      idle,
      started,
      steel,
      queued,
      double,
      armor,
      goods: s.deathSites.flatMap((d: any) => d.items).map((i: any) => i.kind),
      outputs: s.deathSites.map((d: any) => ({ ownerId: d.ownerId, x: d.x, y: d.y })),
      tool: tool.items,
      smith: smith.items,
      wrong: sim.queueProduction('foundry', 'sword'),
    };
  });
  expect(r.started).toEqual({ iron: 0, coal: 0 });
  expect(r.steel).toBe(1);
  expect(r.queued).toBe(true);
  expect(r.double).toBe(true);
  expect(r.armor).toBe(true);
  expect(r.goods).toEqual(expect.arrayContaining(['steel', 'axe', 'armor']));
  expect(r.wrong).toBe(false);
  expect(r.idle).toEqual({ iron: 1, coal: 1 });
  expect(r.outputs).toEqual(
    expect.arrayContaining([
      { ownerId: 'foundry', x: 11, y: 13 },
      { ownerId: 'toolshop', x: 16, y: 13 },
      { ownerId: 'smithy', x: 21, y: 13 },
    ]),
  );
});

test('nosiči doplňují zásobníky pouze fyzickou cestou a nejvýše po pěti', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string);
    const tiles = Array.from({ length: 225 }, (_, i) => ({
      x: i % 15,
      y: Math.floor(i / 15),
      terrain: 'grass',
      variant: 0,
    }));
    const p = {
      ...(window as any).prduch.people[2],
      x: 2,
      y: 2,
      spawn: { x: 2, y: 2 },
      inventory: [],
      equipment: [],
      action: 'carry',
      path: [],
    };
    const world = {
      seed: 1,
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
      tiles,
      tileAt: (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y),
    };
    const sim = new Settlement(world, [p], new Set(), []);
    sim.storages[0].capacity = 100;
    sim.storages[0].items = { wood: 20, steel: 20, rope: 20, coal: 20 };
    sim.buildings.push({ id: 'shop', kind: 'toolshop', x: 7, y: 7, progress: 1, materials: {} });
    sim.update(0);
    const store = sim.storages.find((s: any) => s.id === 'shop');
    const before = { ...store.items };
    let walking = false,
      carried = false,
      max = 0;
    for (let i = 0; i < 1800; i++) {
      sim.update(0.1);
      walking ||= p.path.length > 0;
      carried ||= p.inventory.length > 0;
      advanceSettler(p, 0.1);
      max = Math.max(max, ...(Object.values(store.items) as number[]));
    }
    return { before, items: store.items, max, walking, carried };
  });
  expect(r.before).toEqual({});
  expect(r.items).toEqual({ wood: 5, steel: 5 });
  expect(r.max).toBeLessThanOrEqual(5);
  expect(r.walking).toBe(true);
  expect(r.carried).toBe(true);
});

test('dvě ruce a jedno místo na těle, výzbroj lze sundat a smrt ji nechá na zemi', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { respawnSettler, inventoryCount } = await import('/src/settlers.ts' as string);
    const s = (window as any).prduch,
      p = s.people[1],
      sim = s.settlement;
    const initial = { hands: inventoryCount(p), body: p.equipment.map((i: any) => i.kind) };
    sim.unequip(p, 'armor');
    const ground = s.deathSites.at(-1).items.map((i: any) => i.kind);
    const bodyEmpty = p.equipment.length === 0;
    p.inventory = [
      { kind: 'armor', quantity: 1 },
      { kind: 'axe', quantity: 1 },
    ];
    const equipped = sim.equip(p, 'armor');
    p.inventory.push({ kind: 'wood', quantity: 1 });
    const hands = inventoryCount(p);
    p.health = 0;
    const death = respawnSettler(p);
    return {
      initial,
      ground,
      bodyEmpty,
      equipped,
      hands,
      dead: death.items.map((i: any) => i.kind),
      after: p.equipment,
    };
  });
  expect(r.initial).toEqual({ hands: 2, body: ['armor'] });
  expect(r.ground).toContain('armor');
  expect(r.bodyEmpty).toBe(true);
  expect(r.equipped).toBe(true);
  expect(r.hands).toBe(2);
  expect(r.dead).toEqual(expect.arrayContaining(['armor', 'axe', 'wood']));
  expect(r.after).toEqual([]);
});

test('menu má nové stavby a recepty jsou tlačítka se skutečnými náklady', async ({ page }) => {
  await page.locator('#build-menu-button').click();
  for (const kind of ['foundry', 'toolshop', 'smithy', 'pantry', 'charcoal', 'school'])
    await expect(page.locator(`[data-build-kind=${kind}]`)).toBeVisible();
  await page.evaluate(() => {
    const s = (window as any).prduch,
      b = { id: 'smithy', kind: 'smithy', x: 10, y: 10, progress: 1, materials: {} };
    s.settlement.buildings.push(b);
    s.settlement.update(0);
    s.inspectBuilding(b);
  });
  await expect(page.locator('[data-produce=sword]')).toBeEnabled();
  await expect(page.locator('[data-produce=sword]')).toHaveAttribute(
    'title',
    /Vyrobit až to půjde/,
  );
  await expect(page.locator('[data-produce=armor]')).toBeEnabled();
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.storages.find((s: any) => s.id === 'smithy').items = {
      steel: 5,
      wood: 5,
      rope: 5,
    };
    s.inspectBuilding(s.settlement.buildings.find((b: any) => b.id === 'smithy'));
  });
  const row = page.locator('.production-row:has([data-produce=sword])');
  await expect(page.locator('.factory-stock tr').filter({ hasText: 'Ocel' })).toContainText(
    '5 / 5',
  );
  await expect(page.locator('.factory-stock [data-warehouse-stock=steel]')).toHaveText('0');
  await expect(row.locator('[data-warehouse-stock=sword]')).toHaveText('0');
  await expect(row.locator('.production-description')).toContainText('Meč');
  await expect(row.locator('.production-cost')).toContainText('2× Ocel');
  await expect(row.locator('[data-produce]')).toHaveText('+');
  await expect(row.locator('[data-produce]')).toHaveAttribute('title', 'Vyrobit');
  await expect(row.locator('[data-produce]')).not.toHaveClass(/is-waiting/);
  await row.locator('[data-produce]').focus();
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.storages.find((store: any) => store.id === 'wreck-store').items = {
      steel: 3,
      sword: 2,
    };
    s.hooks.settlement(s.settlement);
  });
  await expect(page.locator('.factory-stock [data-warehouse-stock=steel]')).toHaveText('3');
  await expect(row.locator('[data-warehouse-stock=sword]')).toHaveText('2');
  await expect(row.locator('[data-produce]')).toBeFocused();
  const descriptionBox = (await row.locator('.production-description').boundingBox())!,
    buttonBox = (await row.locator('.production-stepper').boundingBox())!;
  expect(buttonBox.x).toBeGreaterThan(descriptionBox.x + descriptionBox.width);
  await page.locator('[data-produce=sword]').click();
  await expect(page.locator('#building-detail')).toContainText('Meč · 2 dny');
  await page.screenshot({ path: '.preview/kovarna.png' });
});

test('nové budovy se vejdou do stavebního menu i na mobilu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 667 });
  await page.locator('#menu-toggle').click();
  await page.locator('#build-menu-button').click();
  const cards = page.locator('.build-grid [data-build-kind]'),
    first = (await cards.nth(0).boundingBox())!,
    second = (await cards.nth(1).boundingBox())!,
    third = (await cards.nth(2).boundingBox())!;
  expect(Math.abs(first.y - second.y)).toBeLessThan(1);
  expect(second.x).toBeGreaterThan(first.x + first.width);
  expect(third.y).toBeGreaterThan(first.y);
  expect(Math.abs(first.x - third.x)).toBeLessThan(1);
  await expect(page.locator('[data-build-kind=smithy]')).toBeInViewport();
  await expect(page.locator('[data-build-kind=market]')).toBeInViewport();
  await expect(page.locator('[data-build-kind=charcoal]')).toBeInViewport();
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.evaluate(() => {
    const s = (window as any).prduch,
      b = { id: 'mobile-smithy', kind: 'smithy', x: 10, y: 10, progress: 1, materials: {} };
    s.settlement.buildings.push(b);
    s.settlement.update(0);
    s.inspectBuilding(b);
  });
  await expect(page.locator('[data-produce=armor]')).toBeInViewport();
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.evaluate(() => {
    const s = (window as any).prduch,
      b = { id: 'mobile-toolshop', kind: 'toolshop', x: 15, y: 15, progress: 1, materials: {} };
    s.settlement.buildings.push(b);
    s.settlement.update(0);
    s.inspectBuilding(b);
  });
  await expect(page.locator('#building-detail .storage-items')).not.toContainText('Lano');
  await expect(page.locator('[data-produce=rope]')).toBeVisible();
  await expect(page.locator('[data-produce=spade]')).toBeVisible();
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.storages.find((store: any) => store.id === 'mobile-toolshop').items = {
      wood: 1,
      steel: 1,
    };
    s.hooks.settlement(s.settlement);
  });
  const spade = page.locator('[data-produce=spade]');
  await expect(spade).toHaveAttribute('title', 'Vyrobit');
  await spade.click();
  await expect(page.locator('[data-production-count=spade]')).toHaveText('1');
});

test('uhlíř a slévárna umožňují objednat uhlí a zlaté cihly', async ({ page }) => {
  const inspect = (kind: 'charcoal' | 'foundry') =>
    page.evaluate((kind) => {
      const scene = (window as any).prduch;
      const tile = scene.world.tiles.find(({ x, y }: { x: number; y: number }) =>
        scene.settlement.canPlace(x, y, kind),
      );
      const building = scene.settlement.place(kind, tile.x, tile.y);
      building.progress = 1;
      scene.settlement.updateProduction(0);
      scene.drawSettlement();
      scene.inspectBuilding(building);
    }, kind);
  await inspect('charcoal');
  await expect(page.locator('#building-detail h2')).toHaveText('Uhlíř');
  await expect(page.locator('.production-cost')).toHaveText('3× Dřevo');
  await page.locator('[data-produce=coal]').click();
  await expect(page.locator('[data-production-count=coal]')).toHaveText('1');

  await inspect('foundry');
  const gold = page
    .locator('.production-row')
    .filter({ has: page.locator('[data-produce=goldBrick]') });
  await expect(gold.locator('.production-cost')).toHaveText('1× Zlato + 1× Uhlí');
  await page.locator('[data-produce=goldBrick]').click();
  await expect(page.locator('[data-production-count=goldBrick]')).toHaveText('1');
  await expect(page.locator('[data-stock-count=goldBrick]')).toHaveText('0');
});

test('Obchodní centrum vymění 10 kusů ze skladu za surovinu u vchodu', async ({ page }) => {
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const settlement = scene.settlement;
    const site = scene.world.tiles.find(({ x, y }: { x: number; y: number }) =>
      settlement.canPlace(x, y, 'market'),
    );
    const market = settlement.place('market', site.x, site.y);
    market.progress = 1;
    settlement.storages[0].items = { wood: 10 };
    scene.inspectBuilding(market);
  });
  const confirm = page.locator('#confirm-trade');
  await expect(page.locator('#building-detail h2')).toHaveText('Obchodní centrum');
  await page.locator('[data-side=receive][data-resource=wood]').click();
  await expect(confirm).toBeDisabled();
  await page.locator('[data-side=receive][data-resource=coal]').click();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.locator('#trade-result')).toContainText('1× Uhlí');
  await expect(confirm).toBeDisabled();
  expect(
    await page.evaluate(() => {
      const scene = (window as any).prduch;
      return { stock: scene.settlement.warehouseStock.wood, cargo: scene.deathSites.at(-1).items };
    }),
  ).toEqual({ stock: 0, cargo: [{ kind: 'coal', quantity: 1 }] });
});
