import { test, expect } from '@playwright/test';
import { Boarding, RAID } from '../src/boarding';
test('the captain needs a second defender and unguarded planks lose the chart', () => {
  const game = new Boarding();
  const undefended = new Boarding();
  for (let i = 0; i < 4; i++) game.guard(i, i % 3);
  for (let i = 0; i < 2400; i++) {
    if (i === 1200) game.guard(3, 1);
    game.advance(1 / 60);
    undefended.advance(1 / 60);
  }
  expect(undefended.outcome).toBe('lost');
  expect(game.outcome).toBe('won');
  expect(game.defeated).toBe(RAID.length);
});
test('choose the crew, assign defenders, pause and win the boarding fight', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?mapa=2407&kampan=1&mise=2&parta=1,3,7,9');
  await expect(page.locator('[data-guard="3"]')).toContainText('Hynek');
  for (const lane of [0, 1, 2, 1]) await page.locator('[data-plank="' + lane + '"]').click();
  await page.locator('#battle-toggle').click();
  await page.locator('#battle-toggle').click();
  await page.clock.fastForward(30000);
  await expect(page.locator('#score')).toContainText('0 / 9');
  await page.locator('#battle-toggle').click();
  await page.clock.runFor(35000);
  await expect(page.locator('#battle-next')).toBeVisible();
});
