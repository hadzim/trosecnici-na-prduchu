import { test, expect } from '@playwright/test';

test('map, four different crew members, finished village and save', async ({ page }) => {
  await page.goto('/');
  await page.locator('#start-campaign').click();
  await expect(page.locator('[data-mission]')).toHaveCount(4);
  for (const id of [0, 4, 8]) await page.locator('[data-crew="' + id + '"]').click();
  await expect(page.locator('#embark')).toBeDisabled();
  await page.locator('[data-crew="9"]').click();
  await expect(page.locator('[data-crew="1"]')).toBeDisabled();
  await page.locator('#embark').click();
  await page.waitForSelector('[data-ready=true]', { timeout: 30000 });
  const result = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    const st = s.settlement;
    for (const kind of ['house', 'house', 'herbalist', 'armory', 'school', 'mine', 'harbor']) {
      const t = s.world.tiles.find((t: any) => st.canPlace(t.x, t.y, kind));
      const b = st.place(kind, t.x, t.y);
      b.progress = kind === 'harbor' ? 0.99 : 1;
    }
    st.update(0, false);
    s.drawSettlement();
    s.hooks.settlement(st);
    return [
      s.people.map((p: any) => p.name),
      [
        ...new Set(
          s.world.objects.filter((o: any) => o.category === 'predators').map((o: any) => o.kind),
        ),
      ].sort(),
    ];
  });
  expect(result).toEqual([
    ['Jáchym', 'Anička', 'Adinka', 'Hynek'],
    ['bear', 'wolf'],
  ]);
  await expect(page.locator('#campaign-objective')).toContainText('6/7');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.buildings.at(-1).progress = 1;
    s.settlement.update(0, false);
    s.hooks.settlement(s.settlement);
  });
  await expect(page.locator('#campaign-objective a')).toContainText('Na lodi');
  await page.locator('#map-info-button').click();
  await page.locator('#save-game').click();
  await page.locator('#back-to-start').click();
  await page.locator('#continue-game').click();
  await expect(page.locator('#campaign-objective a')).toBeVisible({ timeout: 30000 });
  await page.locator('#campaign-objective a').click();
  await expect(page.locator('[data-mission="2"]')).toHaveAttribute('aria-pressed', 'true');
});
