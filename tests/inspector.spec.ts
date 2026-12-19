import { expect, test } from '@playwright/test';
import { selectOnMap } from './map-input';

test('panel obsahuje jen objekt vybraný na mapě a zásoby se živě aktualizují', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const buildingId = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    let b: any;
    for (const t of s.world.tiles) {
      b = s.settlement.place('warehouse', t.x, t.y);
      if (b) break;
    }
    b.progress = 1;
    s.settlement.storages.push({ id: b.id, x: b.x, y: b.y, capacity: 100, items: { wood: 7 } });
    s.cameras.main.setZoom(0.9).centerOn((b.x - b.y) * 40, (b.x + b.y) * 20 - 1660);
    return b.id;
  });
  await page.waitForTimeout(100);
  const point = await page.evaluate(() => {
    const s = (window as any).prduch,
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    return { x: r.x + c.width / 2, y: r.y + c.height / 2 - 20 * c.zoom };
  });
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#storage-detail')).toBeVisible();
  await expect(page.locator('.capacity')).toHaveText('Obsazeno 7 / 100');
  await expect(page.locator('.storage-items')).not.toContainText('Sekera');
  await page.evaluate((id) => {
    (window as any).prduch.settlement.storages.find((s: any) => s.id === id).items.wood = 9;
  }, buildingId);
  await expect(page.locator('.capacity')).toHaveText('Obsazeno 9 / 100');
  await selectOnMap(page);
  await expect(page.locator('#person-detail')).toBeVisible();
  await expect(page.locator('#storage-detail')).toHaveCount(0);
  await expect(page.locator('#person-actions')).toBeVisible();
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.selectObject(s.world.objects.find((o: any) => o.kind === 'sheep'));
  });
  await expect(page.locator('#object-detail')).toBeVisible();
  await expect(page.locator('#person-detail')).toHaveCount(0);
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.evaluate(() => {
    const s = (window as any).prduch;
    let house: any;
    for (const t of s.world.tiles)
      if (Math.hypot(t.x - s.people[0].x, t.y - s.people[0].y) < 8) {
        house = s.settlement.place('house', t.x, t.y);
        if (house) break;
      }
    house.progress = 1;
    s.people[0].sheltered = house.id;
    s.inspectBuilding(house);
  });
  await page.locator('[data-leave-id=settler-0]').click();
  await expect(page.locator('#person-detail')).toBeVisible();
  expect(await page.evaluate(() => (window as any).prduch.people[0].sheltered)).toBeUndefined();
});

test('panel políčka nabízí jen přípustné stavby a nepoužívá comboboxy', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.hooks.site(0, 0);
  });
  await expect(page.locator('#tile-detail')).toBeVisible();
  await expect(page.locator('#place-house')).toHaveCount(0);
  await expect(page.locator('#place-warehouse')).toHaveCount(0);
  await page.evaluate(() => {
    const s = (window as any).prduch;
    const tile = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y));
    s.hooks.site(tile.x, tile.y);
  });
  await expect(page.locator('#place-house')).toHaveCount(0);
  await expect(page.locator('#place-warehouse')).toHaveCount(0);
  await expect(page.locator('#site-dialog')).toHaveCount(0);
  await page.locator('#build-menu-button').click();
  await expect(page.locator('[data-build-kind=house]')).toBeVisible();
  await selectOnMap(page);
  await expect(page.locator('[data-action]')).toHaveCount(10);
  await page.locator('[data-action=build]').click();
  await expect(page.locator('[data-action=build]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#context-content select')).toHaveCount(0);
});
