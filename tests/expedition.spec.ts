import { test, expect } from '@playwright/test';

test('map, four different crew members, finished village and save', async ({ page }) => {
  await page.goto('/');
  await page.locator('#start-campaign').click();
  await expect(page.locator('[data-mission]')).toHaveCount(7);
  for (const id of [0, 4, 8]) await page.locator('[data-crew="' + id + '"]').click();
  await expect(page.locator('#embark')).toBeDisabled();
  await page.locator('[data-crew="9"]').click();
  await expect(page.locator('[data-crew="1"]')).toBeDisabled();
  await page.locator('#embark').click();
  await page.waitForSelector('[data-ready=true]', { timeout: 30000 });
  await page.locator('#inventory-button').click();
  await expect(page.locator('.inventory-entry[data-item=arrow]')).toBeVisible();
  await expect(page.locator('.inventory-entry[data-item=crossbow]')).toBeVisible();
  await page.locator('#build-menu-button').click();
  await page.locator('[data-build-kind=mine]').click();
  await page.locator('#map-area canvas').first().hover();
  await expect(page.locator('#hover-label')).toHaveText(/Důl · Kámen \+ (Zlato|Železo|Uhlí)/);
  await page.keyboard.press('Escape');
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

test('desert crossbow completes after production, not at order time', async ({ page }) => {
  await page.goto('/?mapa=2408&kampan=1&mise=3&parta=2,4,7,9');
  await page.waitForSelector('[data-ready=true]', { timeout: 30000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    const st = s.settlement;
    const t = s.world.tiles.find((t: any) => st.canPlace(t.x, t.y, 'smithy'));
    const b = st.place('smithy', t.x, t.y);
    b.progress = 1;
    st.update(0, false);
    st.storages.find((store: any) => store.id === b.id).items = { wood: 2, steel: 1, rope: 1 };
    s.inspectBuilding(b);
  });
  await page.locator('[data-produce="crossbow"]').click();
  await expect(page.locator('#campaign-objective a')).toHaveCount(0);
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.update(31, false);
    s.hooks.settlement(s.settlement);
  });
  await expect(page.locator('#campaign-objective a')).toContainText('Džungle');
});

test('use the animal panel to shoot, then tame the queen without a stable', async ({ page }) => {
  await page.goto('/?mapa=2409&kampan=1&mise=4&parta=2,4,7,9');
  await page.waitForSelector('[data-ready=true]', { timeout: 30000 });
  for (const [index, kind] of ['cobra', 'cobra', 'cobra', 'queen'].entries()) {
    await page.evaluate((kind) => {
      const s = (window as any).prduch;
      s.scene.pause();
      s.selectObject(s.world.objects.find((o: any) => o.kind === kind));
    }, kind);
    await page.locator('[data-guardian]').nth(index).click();
    await page.evaluate(() => {
      const s = (window as any).prduch;
      for (let i = 0; i < 400; i++) {
        s.settlement.update(0.25, false);
        s.people.forEach((p: any) => s.simulation.advancePerson(p, 0.25));
      }
      s.hooks.settlement(s.settlement);
    });
  }
  await expect(page.locator('#campaign-objective')).toContainText('kamarádkou');
  await expect(page.locator('#campaign-objective a')).toHaveAttribute('href', '?vyprava=5');
});
