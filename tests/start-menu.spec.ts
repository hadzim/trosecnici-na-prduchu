import { expect, test } from '@playwright/test';

test('free play starts the selected map with limited lives and without predators', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ostrov Prduch' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Kampaň/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Nahrát hru ze souboru/ })).toBeDisabled();
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'Volná hra' }).click();
  const dialog = page.getByRole('dialog', { name: 'Volná hra' });
  await dialog.getByRole('button', { name: 'Zpět' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Volná hra' }).click();
  await dialog.getByLabel('Číslo mapy').fill('2407');
  await dialog.getByLabel('Počet životů na panáčka').selectOption('2');
  await dialog.getByRole('radio', { name: 'Ne', exact: true }).check();
  await dialog.getByRole('button', { name: 'Hrát' }).click();
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });

  const result = await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    const initialLives = scene.people.map((person: { lives: number }) => person.lives);
    const person = scene.people[0];
    scene.wildlife.time = 1e6;
    scene.wildlife.immigrate([]);
    const predators = scene.world.objects.filter(
      (object: { category: string }) => object.category === 'predators',
    ).length;
    person.health = 0;
    scene.respawnDeadPeople();
    const afterFirst = { lives: person.lives, health: person.health };
    person.inventory = [{ kind: 'wood', quantity: 1 }];
    person.health = 0;
    scene.respawnDeadPeople();
    return {
      seed: scene.world.seed,
      initialLives,
      predators,
      afterFirst,
      removed: !scene.people.includes(person),
      drop: scene.deathSites.at(-1).items,
    };
  });
  expect(result).toEqual({
    seed: 2407,
    initialLives: Array(8).fill(2),
    predators: 0,
    afterFirst: { lives: 1, health: 100 },
    removed: true,
    drop: [{ kind: 'wood', quantity: 1 }],
  });
  await page.getByRole('link', { name: 'Zpět do úvodního menu' }).click();
  await expect(page.getByRole('button', { name: 'Volná hra' })).toBeVisible();
});
