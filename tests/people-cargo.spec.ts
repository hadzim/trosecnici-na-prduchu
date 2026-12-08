import { test, expect } from '@playwright/test';

test('seznam postav ukazuje nástroje a náklad a po odložení je odstraní', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    s.people[0].inventory = [
      { kind: 'axe', quantity: 1 },
      { kind: 'wood', quantity: 1 },
    ];
  });
  await page.locator('#people-menu-button').click();
  const row = page.locator('[data-select-person="settler-0"]');
  await expect(row.locator('.people-held')).toHaveCount(2);
  await expect(row.locator('.people-cargo')).toHaveAttribute(
    'aria-label',
    'V rukou: Sekera ×1, Dřevo ×1',
  );
  await expect(row.locator('.people-held svg')).toHaveCount(2);
  await row.focus();
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.people[0].inventory = [{ kind: 'stone', quantity: 2 }];
    s.notifyPeople();
  });
  await expect(row.locator('.people-held')).toHaveCount(1);
  await expect(row.locator('.people-cargo')).toHaveAttribute('aria-label', 'V rukou: Kámen ×2');
  await expect(row.locator('.people-held')).toHaveText('2');
  await expect(row).toBeFocused();
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.people[0].inventory = [];
    s.notifyPeople();
  });
  await expect(row.locator('.people-held')).toHaveCount(0);
  await expect(row).toHaveAttribute('aria-label', /prázdné ruce/);
  await row.click();
  await expect(page.locator('#person-detail h3')).toHaveText('Jáchym');
});
