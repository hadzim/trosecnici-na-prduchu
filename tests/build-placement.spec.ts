import { test, expect } from '@playwright/test';

test('celý půdorys kontroluje překážky a postavy přicházejí k okraji budovy', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { Settlement, footprint } = await import('/src/settlement.ts' as string),
      { findPath, advanceSettler } = await import('/src/settlers.ts' as string);
    const p = structuredClone((window as any).prduch.people[0]);
    Object.assign(p, {
      x: 8,
      y: 6,
      path: [],
      inventory: [{ kind: 'hammer', quantity: 1 }],
      action: 'build',
    });
    const world = {
      objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 }],
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 16 && y < 16 ? { x, y, terrain: 'grass' } : undefined,
    };
    const blocked = new Set(['1,1']),
      sim = new Settlement(world, [p], blocked, []);
    blocked.add('7,7');
    const collision = sim.place('warehouse', 5, 5);
    blocked.delete('7,7');
    p.path = [{ x: 7, y: 7 }];
    const routeCollision = sim.canPlace(5, 5, 'warehouse');
    p.path = [];
    const edge = sim.canPlace(15, 15, 'house');
    const warehouse = sim.place('warehouse', 5, 5);
    const blockedAll = footprint('warehouse', 5, 5).every((c: any) => blocked.has(`${c.x},${c.y}`));
    const insidePath = findPath(world, blocked, { x: 8, y: 6 }, { x: 7, y: 7 });
    const overlap = sim.place('house', 7, 7);
    sim.storages[0].capacity = 50;
    sim.storages[0].items = { wood: 3, stone: 2 };
    // The person is next to the far edge, not next to the anchor at [5,5].
    sim.targetBuilding(p, warehouse);
    for (let i = 0; i < 1400 && warehouse.progress < 1; i++) {
      sim.update(0.1);
      advanceSettler(p, 0.1);
    }
    sim.setAction(p, 'move');
    p.x = 8;
    p.y = 6;
    p.path = [];
    p.inventory.push({ kind: 'gold', quantity: 1 });
    for (let i = 0; i < 40; i++) sim.update(0.1);
    const stored = sim.storages.find((s: any) => s.id === warehouse.id)?.items.gold;
    const house = sim.place('house', 10, 5);
    house.progress = 1;
    p.x = 12;
    p.y = 5;
    p.path = [];
    const enter = sim.enter(p, house);
    sim.update(0.1);
    return {
      collision,
      routeCollision,
      edge,
      blockedAll,
      insidePath,
      overlap,
      progress: warehouse.progress,
      stored,
      enter,
      sheltered: p.sheltered,
      houseId: house.id,
    };
  });
  expect(result.collision).toBeNull();
  expect(result.routeCollision).toBe(false);
  expect(result.edge).toBe(false);
  expect(result.blockedAll).toBe(true);
  expect(result.insidePath).toBeNull();
  expect(result.overlap).toBeNull();
  expect(result.progress).toBe(1);
  expect(result.stored).toBe(1);
  expect(result.enter).toBe(true);
  expect(result.sheltered).toBe(result.houseId);
});

test('bobulový keř ustoupí až po potvrzení platného půdorysu', async ({ page }) => {
  await page.goto('/?mapa=2406&selmy=ne');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const bush = await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.setPaused(true);
    const bush = scene.world.objects.find(
      (object: any) =>
        object.category === 'berries' &&
        scene.settlement.canPlace(object.x - 1, object.y - 1, 'house'),
    );
    const x = bush.x - 1;
    const y = bush.y - 1;
    const count = scene.wildlife.berries.length;
    const valid = scene.settlement.placementCells('house', x, y).every((cell: any) => cell.valid);
    scene.blocked.add(`${x},${y}`);
    const placedWhileBlocked = scene.placeBuilding('house', x, y);
    const stillPresent = scene.world.objects.includes(bush);
    scene.blocked.delete(`${x},${y}`);
    scene.cameras.main.setZoom(1).centerOn((x - y) * 40, (x + y) * 20 - 1660);
    scene.startPlacement('house');
    return { id: bush.id, x: bush.x, y: bush.y, count, valid, placedWhileBlocked, stillPresent };
  });
  expect(bush).toMatchObject({ valid: true, placedWhileBlocked: false, stillPresent: true });
  const point = await page.evaluate(() => {
    const scene = (window as any).prduch;
    const camera = scene.cameras.main;
    const rect = scene.game.canvas.getBoundingClientRect();
    return { x: rect.x + camera.width / 2, y: rect.y + camera.height / 2 };
  });
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#building-detail h2')).toHaveText('Dům');
  await expect
    .poll(() => page.evaluate((id) => (window as any).prduch.sprites.has(id), bush.id))
    .toBe(false);
  const placed = await page.evaluate(({ id, x, y }) => {
    const scene = (window as any).prduch;
    return {
      bushGone: !scene.world.objects.some((object: any) => object.id === id),
      bushCount: scene.wildlife.berries.length,
      blockedByFoundation: scene.blocked.has(`${x},${y}`),
    };
  }, bush);
  expect(placed).toEqual({ bushGone: true, bushCount: bush.count - 1, blockedByFoundation: true });
});

for (const mobile of [false, true])
  test(`stavba se vybírá ikonou a umísťuje s náhledem (${mobile ? 'mobil' : 'počítač'})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const page = await context.newPage();
    await page.goto('http://localhost:5173/?mapa=2406');
    await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
    await page.evaluate(() => {
      (window as any).prduch.setMotion(true);
    });
    if (mobile) await page.locator('#menu-toggle').click();
    await page.locator('#build-menu-button').click();
    await expect(page.locator('#build-menu')).toContainText('2 × 2');
    await expect(page.locator('#build-menu')).toContainText('3 × 3');
    await page.locator('[data-build-kind=house]').click();
    const tile = await page.evaluate(() => {
      const s = (window as any).prduch,
        t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'house'));
      s.cameras.main.setZoom(1).centerOn((t.x - t.y) * 40, (t.x + t.y) * 20 - 1660);
      s.blocked.add(`${t.x + 1},${t.y + 1}`);
      return { x: t.x, y: t.y };
    });
    await page.waitForTimeout(300);
    const point = await page.evaluate(() => {
      const s = (window as any).prduch,
        c = s.cameras.main,
        r = s.game.canvas.getBoundingClientRect();
      return { x: r.x + c.width / 2, y: r.y + c.height / 2 };
    });
    await page.mouse.move(point.x, point.y);
    await page.waitForTimeout(100);
    const preview = await page.evaluate((t) => {
      const s = (window as any).prduch;
      return {
        cells: s.settlement.placementCells('house', t.x, t.y),
        drawn: s.placementPreview.commandBuffer.length > 0,
      };
    }, tile);
    expect(preview.cells).toHaveLength(4);
    expect(preview.cells.filter((c: any) => !c.valid)).toHaveLength(1);
    expect(preview.drawn).toBe(true);
    await page.mouse.click(point.x, point.y);
    expect(await page.evaluate(() => (window as any).prduch.settlement.buildings.length)).toBe(0);
    expect(await page.evaluate(() => (window as any).prduch.placementKind)).toBe('house');
    await page.evaluate((t) => {
      (window as any).prduch.blocked.delete(`${t.x + 1},${t.y + 1}`);
    }, tile);
    await page.mouse.click(point.x, point.y);
    await expect(page.locator('#building-detail h2')).toHaveText('Dům');
    const placed = await page.evaluate(() => {
      const s = (window as any).prduch,
        b = s.settlement.buildings[0];
      return {
        progress: b.progress,
        kind: s.placementKind,
        blocked: [s.blocked.has(`${b.x},${b.y}`), s.blocked.has(`${b.x + 1},${b.y + 1}`)],
      };
    });
    expect(placed).toEqual({ progress: 0, kind: null, blocked: [true, true] });
    await page.locator('#sidebar-map-button').click();
    await expect(page.locator('#map-detail')).toBeVisible();
    await context.close();
  });
