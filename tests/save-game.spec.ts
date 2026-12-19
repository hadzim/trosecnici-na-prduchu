import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('a saved island resumes from the browser and from an exported file', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?mapa=2406&zivoty=3&selmy=ne');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const expected = await page.evaluate(async () => {
    const { SECONDS_PER_YEAR } = await import('/src/game-time.ts' as string);
    const scene = (window as any).prduch;
    scene.scene.pause();
    scene.calendar.elapsed = SECONDS_PER_YEAR + 240;
    scene.simulation.advanceSettlement(0, true);
    scene.settlement.setReserveTarget('wood', 0);
    scene.settlement.setReserveTarget('berries', 12);
    const person = scene.people[0];
    person.lives = 2;
    person.inventory = [{ kind: 'wood', quantity: 1 }];
    person.skills = { chop: 600, build: 100 };
    const tile = scene.world.tiles.find((tile: { x: number; y: number }) =>
      scene.settlement.canPlace(tile.x, tile.y, 'house'),
    );
    const house = scene.settlement.place('house', tile.x, tile.y);
    house.materials.wood = 1;
    const warehouseTile = scene.world.tiles.find((tile: { x: number; y: number }) =>
      scene.settlement.canPlace(tile.x, tile.y, 'warehouse'),
    );
    const warehouse = scene.settlement.place('warehouse', warehouseTile.x, warehouseTile.y);
    warehouse.progress = 1;
    scene.settlement.storages.push({
      id: warehouse.id,
      x: warehouse.x,
      y: warehouse.y,
      size: 3,
      capacity: 100,
      items: { wood: 6, stone: 3, steel: 2 },
    });
    scene.inspectBuilding(warehouse);
    scene.hooks.settlement(scene.settlement);
    scene.wildlife.agents[0].hunger = 23;
    scene.deathSites.push({
      x: person.x,
      y: person.y,
      ownerId: person.id,
      items: [{ kind: 'stone', quantity: 1 }],
    });
    return {
      house: house.id,
      warehouse: warehouse.id,
      person: person.id,
      animal: scene.wildlife.agents[0].object.id,
      elapsed: scene.calendar.elapsed,
      newcomer: scene.people.find((p: { id: string }) => p.id === 'arrival-1').name,
    };
  });
  const upgrade = page.getByRole('button', { name: 'Vylepšit skladiště' });
  await expect(upgrade).toBeEnabled();
  await expect(page.locator('[data-stock-count=wood]')).toHaveText('6');
  await upgrade.click();
  await expect(page.locator('#storage-detail .capacity')).toHaveText('Obsazeno 11 / 100');
  await expect(upgrade).toHaveCount(0);
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const building = scene.settlement.buildings.find((b: any) => b.kind === 'warehouse');
    building.upgrade.materials = { wood: 6, stone: 4 };
    building.upgrade.progress = 0.5;
    scene.settlement.storages.find((store: any) => store.id === building.id).items = { steel: 2 };
    scene.hooks.settlement(scene.settlement);
  });
  await expect(page.locator('#storage-detail .upgrade-progress')).toHaveText('Vylepšení · 50 %');
  await expect(page.locator('[data-stock-count=wood]')).toHaveText('0');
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
    return page.evaluate(({ house, warehouse, person, animal }) => {
      const scene = (window as any).prduch;
      scene.scene.pause();
      const saved = scene.snapshot();
      return {
        seed: saved.seed,
        options: saved.options,
        elapsed: Math.floor(saved.elapsed),
        lastArrivalYear: saved.lastArrivalYear,
        newcomer: scene.people.find((p: { id: string }) => p.id === 'arrival-1').name,
        lives: scene.people.find((p: { id: string }) => p.id === person).lives,
        skills: scene.people.find((p: { id: string }) => p.id === person).skills,
        wood: scene.settlement.buildings.find((b: { id: string }) => b.id === house).materials.wood,
        upgrade: saved.settlement.buildings.find((b: { id: string }) => b.id === warehouse).upgrade,
        storage: saved.settlement.storages.find((s: { id: string }) => s.id === warehouse).capacity,
        reserveTargets: saved.settlement.reserveTargets,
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
    elapsed: expected.elapsed,
    lastArrivalYear: 1,
    newcomer: expected.newcomer,
    lives: 2,
    skills: { chop: 600, build: 100 },
    wood: 1,
    upgrade: { materials: { wood: 6, stone: 4 }, progress: 0.5 },
    storage: 100,
    reserveTargets: { wood: 0, stone: 20, berries: 12 },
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
