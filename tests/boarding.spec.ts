import { test, expect } from '@playwright/test';
import { Boarding, RAID, throughGate } from '../src/boarding';

test('gates count people, halve downwards, and stop at zero', () => {
  expect(throughGate(4, '×2')).toBe(8);
  expect(throughGate(7, '÷2')).toBe(3);
  expect(throughGate(10, '−20')).toBe(0);
  for (const side of [0, 1] as const) {
    const game = new Boarding();
    game.steer(side);
    game.advance(90);
    expect(game.outcome).toBe('lost');
    expect(game.size).toBe(0);
  }
  const game = new Boarding();
  for (const pair of RAID) {
    game.steer(throughGate(game.size, pair[0]) > throughGate(game.size, pair[1]) ? 0 : 1);
    game.advance(game.duration);
  }
  expect(game.outcome).toBe('won');
  expect(game.size).toBe(13);
});
test('steer the chosen crew by touch and keyboard, pause and reach the desert', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/?mapa=2407&kampan=1&mise=2&parta=1,3,7,9');
  await expect(page.locator('#boarding [role=status]')).toContainText('Hynek');
  const deck = page.locator('#boarding canvas');
  await deck.click({ position: { x: (await deck.boundingBox())!.width - 25, y: 140 } });
  await expect(page.locator('[data-lane="1"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#battle-toggle').click();
  await page.clock.runFor(250);
  await page.locator('#battle-toggle').click();
  await expect(page.locator('[data-lane="1"]')).toHaveText('4 ×2 → 8');
  await expect(page.locator('[data-lane="0"]')).toHaveText('4 +2 → 6');
  await page.clock.fastForward(30000);
  await expect(page.locator('#score')).toHaveText('Posádka 4');
  await page.locator('#battle-toggle').click();
  const game = new Boarding();
  for (const pair of RAID) {
    const lane = throughGate(game.size, pair[0]) > throughGate(game.size, pair[1]) ? 0 : 1;
    game.steer(lane);
    await page.keyboard.press(lane ? 'ArrowRight' : 'ArrowLeft');
    await page.clock.runFor(Math.round(game.duration * 1000) + 40);
    game.advance(game.duration);
    await expect(page.locator('#score')).toHaveText('Posádka ' + game.size);
  }
  await expect(page.locator('#battle-next')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('prduch-mise-2'))).toBe('1');
  await page.locator('#battle-toggle').click();
  await expect(page.locator('#score')).toHaveText('Posádka 4');
  await expect(page.locator('#battle-next')).toBeHidden();
});
