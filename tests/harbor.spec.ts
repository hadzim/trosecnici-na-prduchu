import { expect, test } from '@playwright/test';
import { VOYAGE_SUPPLIES } from '../src/harbor';

test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406&selmy=ne');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 25000 });
  await page.evaluate(() => {
    (window as any).prduch.scene.pause();
  });
});

test('a respawned settler returns at the wreck in automatic mode', async ({ page }) => {
  const state = await page.evaluate(() => {
    const scene = (window as any).prduch;
    const person = scene.people[0];
    person.inventory = [{ kind: 'goldBrick', quantity: 1 }];
    person.x += 2;
    person.action = 'chop';
    person.health = 0;
    scene.respawnDeadPeople();
    scene.selectPerson(person.id);
    return {
      atSpawn: person.x === person.spawn.x && person.y === person.spawn.y,
      action: person.action,
      cargo: scene.deathSites.at(-1).items,
    };
  });
  expect(state).toMatchObject({
    atSpawn: true,
    action: 'auto',
    cargo: [{ kind: 'goldBrick', quantity: 1 }],
  });
  await expect(page.locator('[data-action=auto]')).toHaveAttribute('aria-pressed', 'true');
});

test('harbor can be built on the coast and permits departure only with all required cargo', async ({
  page,
}) => {
  await page.locator('#build-menu-button').click();
  await expect(page.locator('[data-build-kind=harbor]')).toBeVisible();
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const tile = scene.world.tiles.find(({ x, y }: { x: number; y: number }) =>
      scene.settlement.canPlace(x, y, 'harbor'),
    );
    if (!scene.placeBuilding('harbor', tile.x, tile.y)) throw new Error('No coastal harbor site');
    const harbor = scene.settlement.buildings.at(-1);
    harbor.progress = 1;
    scene.drawSettlement();
    scene.inspectBuilding(harbor);
  });
  await page.getByRole('button', { name: 'Založit stavbu lodi' }).click();
  await expect(page.locator('.harbor-detail [data-harbor-item=rope] strong')).toHaveText('0 / 6');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const harbor = scene.settlement.buildings.at(-1);
    harbor.ship = { progress: 1, materials: { wood: 20, rope: 6, steel: 4 } };
    harbor.shipCargo = { goldBrick: 49, berries: 20, wood: 10 };
    scene.drawSettlement();
    scene.hooks.settlement(scene.settlement);
  });
  const depart = page.getByRole('button', { name: 'Opustit ostrov' });
  await expect(depart).toBeDisabled();
  await expect(page.locator('[data-harbor-item=goldBrick] strong')).toHaveText('49 / 50');
  for (const [kind, quantity] of Object.entries({
    axe: 5,
    bow: 5,
    pickaxe: 5,
    hammer: 5,
    rope: 5,
    stone: 10,
  })) {
    await expect(page.locator(`[data-harbor-item=${kind}] strong`)).toHaveText(`0 / ${quantity}`);
  }
  await page.evaluate((supplies) => {
    const scene = (window as any).prduch;
    const harbor = scene.settlement.buildings.at(-1);
    harbor.shipCargo = { ...supplies, stone: 9 };
    scene.hooks.settlement(scene.settlement);
  }, VOYAGE_SUPPLIES);
  await expect(depart).toBeDisabled();
  const cargo = await page.evaluate(async () => {
    const { parseSave } = await import('/src/game-save.ts' as string);
    const scene = (window as any).prduch;
    const harbor = scene.settlement.buildings.at(-1);
    harbor.shipCargo.stone++;
    scene.hooks.settlement(scene.settlement);
    const saved = parseSave(JSON.stringify(scene.snapshot()));
    return saved.settlement.buildings.at(-1).shipCargo;
  });
  expect(cargo).toEqual(VOYAGE_SUPPLIES);
  const crew = await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.people[0].skills = { mine: 125 };
    scene.people[0].lives = 2;
    return scene.people.map((person: any) => person.id);
  });
  await depart.click();
  await expect(page.getByRole('heading', { name: 'Hornatý ostrov' })).toBeVisible();
  await expect(page.locator('#context-content')).toContainText('Dovezené zásoby najdeš u lodi.');
  await expect(page).toHaveURL(/[?&]vysocina=1/);
  const landing = await page.evaluate(async () => {
    const { parseSave } = await import('/src/game-save.ts' as string);
    const scene = (window as any).prduch;
    const saved = parseSave(JSON.stringify(scene.snapshot()));
    return {
      seed: saved.seed,
      crew: saved.people.map((person: any) => person.id),
      skills: saved.people[0].skills,
      lives: saved.people[0].lives,
      island: saved.islandNumber,
      disasterScheduled: (saved.disasters?.nextAt ?? 0) > saved.elapsed,
      peaks: scene.world.tiles.filter((tile: any) => tile.elevation === 3).length,
      buildings: saved.settlement.buildings.length,
      stock: saved.settlement.storages[0].items,
    };
  });
  expect(landing.seed).not.toBe(2406);
  expect(landing.peaks).toBeGreaterThan(0);
  expect(landing).toMatchObject({
    crew,
    skills: { mine: 125 },
    lives: 2,
    island: 2,
    disasterScheduled: true,
    buildings: 0,
    stock: VOYAGE_SUPPLIES,
  });

  const afterUfo = await page.evaluate(async () => {
    const { parseSave } = await import('/src/game-save.ts' as string);
    const { randomFrom } = await import('/src/world.ts' as string);
    const scene = (window as any).prduch;
    const saved = parseSave(JSON.stringify(scene.snapshot()));
    saved.disasters!.nextAt = saved.elapsed;
    saved.disasters!.randomState = Array.from({ length: 100 }, (_, seed) => seed).find(
      (seed) => randomFrom(seed)() >= 0.8,
    )!;
    scene.loadIsland(saved.seed, saved);
    scene.setPaused(false);
    scene.update(performance.now(), 50);
    return {
      count: scene.people.length,
      stock: scene.settlement.warehouseStock,
      report: scene.lastDisaster?.kind,
    };
  });
  expect(afterUfo).toEqual({ count: crew.length - 1, stock: VOYAGE_SUPPLIES, report: 'ufo' });
  await expect(page.locator('#toast')).toContainText('UFO odneslo postavu');
  await page.locator('#map-info-button').click();
  await expect(page.locator('#map-detail')).toContainText('UFO odneslo postavu');
});
