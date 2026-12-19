import { expect, test, type Page } from '@playwright/test';

const disasters = [
  ['tornado', 'Tornádo'],
  ['fire', 'Požár'],
  ['earthquake', 'Zemětřesení'],
  ['flood', 'Povodeň'],
  ['ufo', 'UFO'],
] as const;

async function triggerDisaster(page: Page, index: number) {
  await page.evaluate(async (index) => {
    const { IslandDisasters } = await import('/src/island-disasters.ts' as string);
    const { randomFrom } = await import('/src/world.ts' as string);
    const scene = (window as any).prduch;
    const randomState = Array.from({ length: 100 }, (_, seed) => seed).find(
      (seed) => Math.floor(randomFrom(seed)() * 5) === index,
    )!;
    const elapsed = scene.calendar.elapsed;
    scene.simulation.disasters = new IslandDisasters(scene.world.seed, elapsed, {
      nextAt: elapsed,
      randomState,
    });
    scene.update(performance.now(), 50);
  }, index);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406&selmy=ne&vysocina=1');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => (window as any).prduch.setPaused(false));
});

test('každá pohroma má krátkou animaci a mapu lze mezitím ovládat', async ({ page }) => {
  const effect = page.locator('.disaster-effect');
  for (const [index, [kind, name]] of disasters.entries()) {
    await triggerDisaster(page, index);
    await expect(effect).toHaveAttribute('data-kind', kind);
    await expect(effect).toHaveCSS('animation-name', 'disaster-show');
    await expect(effect).toHaveCSS('pointer-events', 'none');
    await expect(page.locator('#toast')).toContainText(name);
  }
  await page.locator('#map-info-button').click();
  await expect(page.locator('#map-detail')).toContainText('UFO odneslo postavu');
  await expect(effect).toHaveCount(0, { timeout: 5000 });
});

test('omezený pohyb ponechá hlášku o pohromě viditelnou', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await triggerDisaster(page, 2);
  await expect(page.locator('#toast')).toContainText('Zemětřesení');
  await expect(page.locator('.disaster-effect')).toHaveCount(0);
});
