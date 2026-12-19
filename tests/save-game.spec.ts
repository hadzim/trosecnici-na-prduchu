import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('a saved island resumes from the browser and from an exported file', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?mapa=2406&zivoty=3&selmy=ne');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const expected = await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    const person = scene.people[0];
    person.lives = 2;
    person.inventory = [{ kind: 'wood', quantity: 1 }];
    scene.calendar.elapsed = 240;
    const tile = scene.world.tiles.find((tile: { x: number; y: number }) =>
      scene.settlement.canPlace(tile.x, tile.y, 'house'),
    );
    const house = scene.settlement.place('house', tile.x, tile.y);
    house.materials.wood = 1;
    scene.wildlife.agents[0].hunger = 23;
    scene.deathSites.push({
      x: person.x,
      y: person.y,
      ownerId: person.id,
      items: [{ kind: 'stone', quantity: 1 }],
    });
    return { house: house.id, person: person.id, animal: scene.wildlife.agents[0].object.id };
  });
  await page.locator('#map-info-button').click();
  await page.getByRole('button', { name: 'Uložit hru', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('Hra uložena');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Stáhnout do souboru' }).click();
  const file = await readFile((await (await pending).path())!);

  const inspectSave = async () => {
    await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', {
      timeout: 30000,
    });
    return page.evaluate(({ house, person, animal }) => {
      const scene = (window as any).prduch;
      scene.scene.pause();
      const saved = scene.snapshot();
      return {
        seed: saved.seed,
        options: saved.options,
        elapsed: Math.floor(saved.elapsed),
        lives: scene.people.find((p: { id: string }) => p.id === person).lives,
        wood: scene.settlement.buildings.find((b: { id: string }) => b.id === house).materials.wood,
        hunger: Math.floor(
          scene.wildlife.agents.find((a: { object: { id: string } }) => a.object.id === animal)
            .hunger,
        ),
        carried: scene.people[0].inventory,
        adinka: scene.people.find((p: { id: string }) => p.id === 'settler-8').appearance,
        hynek: scene.people.find((p: { id: string }) => p.id === 'settler-9').appearance,
        ground: scene.deathSites.at(-1).items,
      };
    }, expected);
  };
  const state = {
    seed: 2406,
    options: { lives: 3, predators: false },
    elapsed: 240,
    lives: 2,
    wood: 1,
    hunger: 23,
    carried: [{ kind: 'wood', quantity: 1 }],
    adinka: 'unicorn-mask',
    hynek: 'feather-headband',
    ground: [{ kind: 'stone', quantity: 1 }],
  };
  await page.getByRole('link', { name: 'Zpět do úvodního menu' }).click();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  expect(await inspectSave()).toEqual(state);

  await page.getByRole('link', { name: 'Zpět do úvodního menu' }).click();
  const input = page.locator('#game-file');
  await input.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(page.locator('#save-error')).toBeVisible();
  await input.setInputFiles({ name: 'prduch.json', mimeType: 'application/json', buffer: file });
  expect(await inspectSave()).toEqual(state);
});
