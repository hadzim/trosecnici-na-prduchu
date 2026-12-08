import { expect, test } from '@playwright/test';
import { selectOnMap } from './map-input';

test('název ostrova otevírá aktuální přehled mapy a její ovládání', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(page.locator('#new-island')).toBeHidden();
  await selectOnMap(page);
  await expect(page.locator('#person-detail')).toBeVisible();
  await page.locator('#map-info-button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#map-detail')).toBeVisible();
  await expect(page.locator('#map-detail')).toContainText('84 × 84 políček');
  await expect(page.locator('#person-detail')).toHaveCount(0);
  await expect(page.locator('#seed-label')).toBeVisible();
  await expect(page.locator('#new-island')).toBeVisible();
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.world.objects = s.world.objects.filter((o: any) => o.category !== 'predators');
    s.wildlife.agents = s.wildlife.agents.filter((a: any) => a.object.category !== 'predators');
  });
  const predators = page.locator('#map-detail .storage-items>div').filter({ hasText: 'Šelmy' });
  await expect(predators.locator('strong')).toHaveText('0');
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.locator('#clear-selection').click();
  await expect(page.locator('#map-detail')).toHaveCount(0);
  await expect(page.locator('#new-island')).toBeHidden();
});

test('název ostrova otevře přehled i na mobilu', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto('http://localhost:5173/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.locator('#map-info-button').tap();
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  await expect(page.locator('#map-detail')).toBeVisible();
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.locator('#sidebar-scrim').tap({ position: { x: 340, y: 300 } });
  await page.waitForTimeout(350);
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  await context.close();
});
