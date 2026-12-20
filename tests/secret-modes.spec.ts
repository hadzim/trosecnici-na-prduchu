import { expect, test } from '@playwright/test';

test('secret codes toggle independently, ignore form input and are saved', async ({ page }) => {
  await page.goto('/?mapa=2406&selmy=ne');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    const input = document.createElement('input');
    input.id = 'secret-code-test-input';
    document.body.append(input);
    input.focus();
  });
  const modes = () => page.evaluate(() => (window as any).prduch.secretModes);
  await page.keyboard.type('iddqdidkfa');
  expect(await modes()).toEqual({ hostileAnimals: false, autoHunt: false });
  await page.evaluate(() => document.querySelector('#secret-code-test-input')!.remove());

  await page.keyboard.type('iddqd');
  await expect(page.locator('#toast')).toContainText('Útok zvířat · zapnuto');
  await page.keyboard.type('idkfa');
  await expect(page.locator('#toast')).toContainText('Hromadný lov · zapnuto');
  expect(await modes()).toEqual({ hostileAnimals: true, autoHunt: true });
  const saved = await page.evaluate(async () => {
    const { parseSave } = await import('/src/game-save.ts' as string);
    return parseSave(JSON.stringify((window as any).prduch.snapshot())).secretModes;
  });
  expect(saved).toEqual({ hostileAnimals: true, autoHunt: true });

  await page.keyboard.type('iddqd');
  expect(await modes()).toEqual({ hostileAnimals: false, autoHunt: true });
  await page.keyboard.type('idkfa');
  await expect(page.locator('#toast')).toContainText('Hromadný lov · vypnuto');
  expect(await modes()).toEqual({ hostileAnimals: false, autoHunt: false });
});
