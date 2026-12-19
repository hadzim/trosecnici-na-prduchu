import { expect, test } from '@playwright/test';
import { selectOnMap } from './map-input';

test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.evaluate(() => (window as any).prduch.setMotion(true));
});

test('přehled ukazuje všechny postavy a průběžně aktualizuje zdraví a činnost', async ({
  page,
}) => {
  await page.locator('#sidebar-map-button').click();
  await page.locator('#people-menu-button').click();
  await expect(page.locator('#map-detail')).toHaveCount(0);
  await expect(page.locator('#people-menu-button svg')).toHaveCount(1);
  const rows = page.locator('[data-select-person]');
  await expect(rows).toHaveCount(10);
  await expect(rows.locator('strong')).toHaveText([
    'Jáchym',
    'Kryštof',
    'Éďa',
    'Štěpa',
    'Anička',
    'Justýnka',
    'Mirunka',
    'Lída',
    'Adinka',
    'Hynek',
  ]);
  await expect(rows.first().locator('.people-health')).toHaveText('100 / 100');
  await expect(rows.first().locator('.people-activity')).not.toBeEmpty();
  await rows.first().focus();
  // Keep the worker's next destination far enough away to observe its current journey.
  await page.evaluate(() => {
    const person = (window as any).prduch.people[0];
    person.health = 32;
    person.workStatus = 'Nese dřevo do skladu';
    person.path = [{ x: person.x + 5, y: person.y }];
  });
  await expect(rows.first().locator('.people-health')).toHaveText('32 / 100');
  await expect(rows.first().locator('.people-activity')).toHaveText('Nese dřevo do skladu');
  await expect(rows.first()).toHaveAttribute('data-health', 'low');
  await expect(rows.first()).toBeFocused();
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.screenshot({ path: '.preview/prehled-postav.png' });
  await page.locator('#build-menu-button').click();
  await expect(page.locator('#people-menu')).toHaveCount(0);
  await expect(page.locator('#build-menu')).toBeVisible();
});

test('výběr ze seznamu otevře stejný detail i ovládání jako výběr na mapě', async ({ page }) => {
  await selectOnMap(page, 'settler-2');
  const detail = await page.locator('#person-detail').textContent();
  await page.locator('#people-menu-button').click();
  await expect(page.locator('#person-detail')).toHaveCount(0);
  await page.locator('[data-select-person="settler-2"] strong').click();
  await expect(page.locator('#people-menu')).toHaveCount(0);
  await expect(page.locator('#person-detail')).toHaveText(detail!);
  expect(await page.evaluate(() => (window as any).prduch.selectedPerson?.id)).toBe('settler-2');
  await page.locator('[data-action=build]').click();
  await expect(page.locator('[data-action=build]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as any).prduch.people[2].action)).toBe('build');
});

for (const height of [667, 844]) {
  test(`přehled a výběr fungují na mobilu bez posouvání menu (${height})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height });
    await page.locator('#menu-toggle').click();
    await page.locator('#people-menu-button').click();
    await expect(page.locator('#sidebar')).toHaveClass(/open/);
    await expect(page.locator('[data-select-person]')).toHaveCount(10);
    expect(
      await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight),
    ).toBe(true);
    await expect(page.locator('[data-select-person="settler-9"]')).toBeInViewport();
    await page.locator('[data-select-person="settler-9"]').click();
    await expect(page.locator('#person-detail h3')).toHaveText('Hynek');
    await expect(page.locator('#person-actions')).toBeVisible();
    expect(await page.evaluate(() => (window as any).prduch.selectedPerson?.id)).toBe('settler-9');
  });
}
