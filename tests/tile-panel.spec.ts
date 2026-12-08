import { expect, test, type Page } from '@playwright/test';

test('kliknutí vedle předmětů ukáže součet za políčko a odnášení aktualizuje otevřený panel', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const tile = await page.evaluate(async () => {
    const s = (window as any).prduch,
      { toWorld } = await import('/src/world.ts' as string);
    s.setMotion(true);
    const t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'warehouse'));
    s.deathSites.push(
      { ownerId: 'tree', x: t.x, y: t.y, items: [{ kind: 'wood', quantity: 4 }] },
      {
        ownerId: 'tools',
        x: t.x + 0.1,
        y: t.y,
        items: [
          { kind: 'stone', quantity: 2 },
          { kind: 'axe', quantity: 1 },
          { kind: 'wood', quantity: 1 },
        ],
      },
      { ownerId: 'neighbour', x: t.x + 1, y: t.y, items: [{ kind: 'wood', quantity: 9 }] },
    );
    s.syncGroundItems();
    const p = toWorld(t.x, t.y),
      c = s.cameras.main;
    c.setZoom(2).centerOn(p.x, p.y - 40);
    return { x: t.x, y: t.y };
  });
  await page.waitForTimeout(100);
  const point = await page.evaluate(async (t) => {
    const s = (window as any).prduch,
      { toWorld, toTile } = await import('/src/world.ts' as string);
    const p = toWorld(t.x, t.y),
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    for (let dy = -16; dy <= 16; dy += 3)
      for (let dx = -35; dx <= 35; dx += 3) {
        const tile = toTile(p.x + dx, p.y + dy);
        if (tile.x !== t.x || tile.y !== t.y) continue;
        const x = c.width / 2 + (p.x + dx - c.scrollX - c.width / 2) * c.zoom,
          y = c.height / 2 + (p.y + dy - c.scrollY - c.height / 2) * c.zoom;
        if (s.pickDrop(x, y) === null && !s.pickObject(x, y) && !s.pickPerson(x, y))
          return { x: x + r.x, y: y + r.y };
      }
    throw Error('Není vidět samotné políčko vedle předmětů');
  }, tile);
  await page.mouse.click(point.x, point.y);
  const detail = page.locator('#tile-detail #ground-detail'),
    row = (name: string) =>
      detail.locator('.storage-items > div').filter({ hasText: name }).locator('strong');
  await expect(detail).toBeVisible();
  await expect(row('Dřevo')).toHaveText('5');
  await expect(row('Kámen')).toHaveText('2');
  await expect(row('Sekera')).toHaveText('1');
  await expect(detail.locator('svg')).toHaveCount(3);
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.deathSites[0].items[0].quantity = 1;
    s.deathSites[1].items = [
      { kind: 'stone', quantity: 1 },
      { kind: 'wood', quantity: 1 },
    ];
  });
  await expect(row('Dřevo')).toHaveText('2');
  await expect(row('Kámen')).toHaveText('1');
  await expect(detail).not.toContainText('Sekera');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.deathSites[0].items = [];
    s.deathSites[1].items = [];
  });
  await expect(detail).toContainText('Na zemi nic neleží.');
  await expect(detail.locator('.storage-items > div')).toHaveCount(0);
});

async function clickFreeTile(page: Page) {
  // Use real pointer input and find exposed ground, not a tree canopy or a HUD control.
  const point = await page.evaluate(() => {
    const s = (window as any).prduch,
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    for (let y = 170; y < c.height - 150; y += 13)
      for (let x = Math.min(290, c.width - 50); x < c.width - 65; x += 13) {
        const world = c.getWorldPoint(x, y),
          tileX = Math.round(world.x / 80 + (world.y + 1660) / 40),
          tileY = Math.round((world.y + 1660) / 40 - world.x / 80);
        if (s.settlement.canPlace(tileX, tileY) && !s.pickObject(x, y) && !s.pickPerson(x, y))
          return { x: r.x + x, y: r.y + y };
      }
    throw Error('Nenalezeno volné políčko');
  });
  await page.mouse.click(point.x, point.y);
}

for (const mobile of [false, true])
  test(`dlaždice používá pouze levé menu (${mobile ? 'mobil' : 'počítač'})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const page = await context.newPage();
    await page.goto('http://localhost:5173/?mapa=2406');
    await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', {
      timeout: 15000,
    });
    await page.evaluate(() => {
      (window as any).prduch.setMotion(true);
      (window as any).modalCalls = 0;
      const original = HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal = function () {
        (window as any).modalCalls++;
        return original.call(this);
      };
    });
    await clickFreeTile(page);
    await expect(page.locator('#sidebar #tile-detail')).toBeVisible();
    await expect(page.locator('#sidebar [data-build-kind], #place-house')).toHaveCount(0);
    await expect(page.locator('dialog[open], [aria-modal=true]')).toHaveCount(0);
    await expect(page.locator('#sidebar-scrim')).toBeHidden();
    const firstTile = await page.locator('#tile-detail h2').textContent();
    await page.waitForTimeout(250);
    // With the menu open, map input must still reach the canvas.
    await page.mouse.click(
      (await page.locator('#game').boundingBox())!.x + (mobile ? 330 : 1000),
      250,
    );
    await expect(page.locator('#tile-detail h2')).not.toHaveText(firstTile!);
    expect(await page.evaluate(() => (window as any).modalCalls)).toBe(0);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await context.close();
  });
