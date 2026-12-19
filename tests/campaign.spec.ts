import { expect, test } from '@playwright/test';

test('campaign unlocks actions and buildings in order and resumes at its saved step', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Kampaň/ }).click();
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const objective = page.locator('#campaign-objective');
  await expect(objective).toHaveAttribute('data-step', '0');
  await expect(page.locator('#build-menu-button')).toBeDisabled();
  const selection = await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    scene.selectPerson(scene.people[0].id);
    scene.setAction('chop');
    return scene.people[0].action;
  });
  expect(selection).not.toBe('chop');
  await expect(page.locator('#person-actions button')).toHaveCount(1);
  await expect(page.locator('[data-action=move]')).toBeVisible();

  async function complete(step: number) {
    await page.evaluate((step) => {
      const scene = (window as any).prduch,
        settlement = scene.settlement,
        [person, companion] = scene.people;
      if (step === 0) person.x = person.spawn.x + 1;
      if (step === 1) settlement.storages[0].items.wood = 2;
      if (step === 2) settlement.storages[0].items.stone = 1;
      if (step === 3 || step === 5) {
        const kind = step === 3 ? 'house' : 'warehouse';
        const tile = scene.world.tiles.find((tile: { x: number; y: number }) =>
          settlement.canPlace(tile.x, tile.y, kind),
        );
        settlement.place(kind, tile.x, tile.y).progress = 1;
      }
      if (step === 4) person.sheltered = companion.sheltered = settlement.buildings[0].id;
      settlement.update(0, false);
      scene.hooks.settlement(settlement);
    }, step);
    await expect(objective).toHaveAttribute('data-step', String(step + 1));
  }

  await complete(0);
  await expect(page.locator('[data-action=chop]')).toBeVisible();
  await expect(page.locator('[data-action=stone]')).toHaveCount(0);
  await complete(1);
  await expect(page.locator('[data-action=stone]')).toBeVisible();
  await complete(2);
  await page.locator('#build-menu-button').click();
  await expect(page.locator('[data-build-kind]')).toHaveCount(1);
  await expect(page.locator('[data-build-kind=house]')).toBeVisible();
  await complete(3);
  await complete(4);
  await expect(page.locator('[data-build-kind]')).toHaveCount(2);

  await page.locator('#map-info-button').click();
  await page.getByRole('button', { name: 'Uložit hru', exact: true }).click();
  await page.getByRole('link', { name: 'Zpět do úvodního menu' }).click();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await expect(objective).toHaveAttribute('data-step', '5', { timeout: 30000 });
  await page.evaluate(() => {
    (window as any).prduch.scene.pause();
  });
  await complete(5);
  await page.locator('#build-menu-button').click();
  await expect(page.locator('[data-build-kind]')).toHaveCount(10);
});
