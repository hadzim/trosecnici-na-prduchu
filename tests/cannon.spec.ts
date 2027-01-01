import { test, expect } from '@playwright/test';

test('old island completions keep their IDs and the new sea battle leads to the jungle', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/');
  await page.evaluate(() => {
    for (const id of [1, 2, 3, 4]) localStorage.setItem('prduch-mise-' + id, '1');
  });
  await page.locator('#start-campaign').click();
  await expect(page.locator('.mission-intro h3')).toHaveText('4. Děla na obzoru');
  await expect(page.locator('[data-mission="4"]')).toHaveText('✓ 5. Džungle');
  for (const id of [1, 4, 8, 2]) await page.locator('[data-crew="' + id + '"]').click();
  await page.locator('#embark').click();
  const deck = page.locator('#cannon canvas');
  await expect(deck).toBeVisible();
  await expect(page).toHaveURL(/mise=8&parta=1,4,8,2/);
  const box = (await deck.boundingBox())!;
  const scale = box.width / 1000;
  let sunk = 0;
  for (const [right, down] of [
    [64, 76],
    [-116, 38],
    [125, 113],
    [149, 43],
    [-14, 122],
    [-149, 66],
  ]) {
    const x = box.x + box.width / 2;
    const y = box.y + 480 * scale;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + right * scale, y + down * scale);
    await page.clock.runFor(90);
    await expect(page.locator('#cannon [role=status]')).toContainText('Zamířeno');
    await page.mouse.up();
    if (!sunk) {
      await page.locator('#cannon-pause').click();
      await page.clock.runFor(2500);
      await expect(page.locator('#cannon-sunk')).toHaveText('Potopeno 0 / 6');
      await page.locator('#cannon-retry').click();
    }
    await page.clock.runFor(2700);
    await expect(page.locator('#cannon-sunk')).toHaveText('Potopeno ' + ++sunk + ' / 6');
  }
  await expect(page.locator('#cannon-health')).toHaveText('♥♥♥');
  expect(await page.evaluate(() => localStorage.getItem('prduch-mise-8'))).toBe('1');
  await page.locator('#cannon-next').click();
  await expect(page.locator('.mission-intro h3')).toHaveText('5. Džungle');
  await expect(page.locator('[data-mission="8"]')).toContainText('✓');
});

test('a miss starts the pirate fuse, changing tabs pauses play and losing allows a fresh attempt', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/?mapa=2413&kampan=1&mise=8&parta=1,3,7,9');
  await expect(page.locator('#cannon canvas')).toBeVisible();
  await page.keyboard.press('Space');
  await page.clock.runFor(1050);
  await expect(page.locator('#cannon [role=status]')).toContainText('Vedle');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document, 'hidden');
  });
  await expect(page.locator('#cannon-pause')).toHaveText('Pokračovat');
  await page.keyboard.press('Escape');
  await page.clock.runFor(31000);
  await expect(page.locator('#cannon-health')).toHaveText('♡♡♡');
  await expect(page.locator('#cannon-next')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('prduch-mise-8'))).toBeNull();
  await page.locator('#cannon-retry').click();
  await expect(page.locator('#cannon-health')).toHaveText('♥♥♥');
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await page.clock.runFor(1200);
  await expect(page.locator('#cannon-sunk')).toHaveText('Potopeno 1 / 6');
});

test.describe('touchscreen', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 810 } });
  test('a finger can pull and fire from the deck', async ({ page }) => {
    await page.goto('/?mapa=2413&kampan=1&mise=8&parta=0,3,5,9');
    const deck = page.locator('#cannon canvas');
    await expect(deck).toBeVisible();
    const box = (await deck.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2,
      y = box.y + box.height * 0.7;
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 23, y: y + 27 }],
    });
    await expect(page.locator('#cannon [role=status]')).toContainText('Zamířeno');
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('#cannon-sunk')).toHaveText('Potopeno 1 / 6');
  });
});
