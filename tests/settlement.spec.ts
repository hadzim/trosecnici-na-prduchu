import { selectOnMap } from './map-input';
import { expect, test } from '@playwright/test';

test('an automatic settler walks to a house and recovers there', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const personId = await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    const person = scene.people[0];
    const tile = scene.world.tiles.find(
      (tile: { x: number; y: number }) =>
        Math.hypot(tile.x - person.x, tile.y - person.y) < 8 &&
        Math.hypot(tile.x - person.x, tile.y - person.y) >= 3 &&
        scene.settlement.canPlace(tile.x, tile.y, 'house'),
    );
    const house = scene.settlement.place('house', tile.x, tile.y);
    house.progress = 1;
    person.health = 50;
    person.inventory = [];
    scene.settlement.setReserveTarget('wood', 0);
    scene.settlement.setReserveTarget('stone', 0);
    scene.selectPerson(person.id);
    return person.id;
  });
  await page.locator('[data-action=auto]').click();
  const arrival = await page.evaluate(() => {
    const scene = (window as any).prduch;
    const person = scene.selectedPerson;
    const house = scene.settlement.buildings.find((b: any) => b.kind === 'house');
    scene.settlement.update(0, false);
    const walking = person.path.length > 0;
    scene.simulation.advancePerson(person, 30);
    scene.settlement.update(0, false);
    scene.inspectBuilding(house);
    return { walking, arrived: person.sheltered === house.id, action: person.action };
  });
  expect(arrival).toEqual({ walking: true, arrived: true, action: 'auto' });
  const recovery = page.locator(`[data-house-recovery="${personId}"]`);
  await expect(recovery).toHaveText('50 / 100 · Zotavení za 2 dny');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.settlement.update(15, false);
    scene.hooks.settlement(scene.settlement);
  });
  await expect(recovery).toHaveText('75 / 100 · Zotavení za 1 den');
  await page.locator(`[data-leave-id="${personId}"]`).click();
  await expect(recovery).toHaveCount(0);
});

test('parcely, práce, sklad, automatika a dvoumístný úkryt fungují společně', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const errors = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
    const { advanceSettler } = await import('/src/settlers.ts' as string);
    const { isProtected } = await import('/src/wildlife.ts' as string);
    const { MINERAL_MAX, MINERAL_MINING_SECONDS } = await import('/src/minerals.ts' as string);
    const people = structuredClone((window as any).prduch.people.slice(0, 3));
    people.forEach((p: any, i: number) => {
      p.x = 2;
      p.y = 2 + i;
      p.path = [];
    });
    const objects = [
      { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 2, y: 1, variant: 0 },
      { id: 'tree', kind: 'pine', category: 'trees', x: 5, y: 2, variant: 0 },
      { id: 'stone', kind: 'stone', category: 'rocks', x: 5, y: 4, variant: 0 },
      { id: 'iron', kind: 'iron', category: 'minerals', x: 6, y: 4, variant: 0 },
      { id: 'sheep', kind: 'sheep', category: 'animals', x: 7, y: 4, variant: 0 },
      { id: 'wolf', kind: 'wolf', category: 'predators', x: 8, y: 4, variant: 0 },
    ];
    const tiles = Array.from({ length: 196 }, (_, i) => ({
      x: i % 14,
      y: Math.floor(i / 14),
      terrain: 'grass',
      variant: 0,
    }));
    const world = {
      seed: 1,
      objects,
      tiles,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 14 && y < 14 ? tiles[y * 14 + x] : undefined,
    };
    const blocked = new Set<string>(
      objects
        .filter((o) => !['animals', 'predators'].includes(o.category))
        .map((o) => `${o.x},${o.y}`),
    );
    const drops = [
      { ownerId: people[0].id, x: 9.25, y: 5, items: [{ kind: 'gold', quantity: 2 }] },
    ];
    const sim = new Settlement(world, people, blocked, drops);
    sim.storages[0].capacity = 100;
    sim.storages[0].items = { axe: 1, pickaxe: 1, hammer: 1, wood: 3, stone: 2 };
    const errors: string[] = [];
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        sim.update(0.1);
        people.forEach((p: any) => advanceSettler(p, 0.1));
      }
    };
    const warehouse = sim.place('warehouse', 3, 6);
    if (!warehouse || sim.place('house', 3, 6) || sim.place('house', 5, 2))
      errors.push('neplatná parcela');
    run(15);
    if (warehouse.progress !== 0) errors.push('stavba bez dělníka');
    sim.setAction(people[0], 'auto');
    run(130);
    if (warehouse.progress !== 1 || !Object.values(sim.stock).some((n: any) => n > 0))
      errors.push('automatika nepostavila sklad a neuložila náklad');
    sim.setAction(people[0], 'move');
    for (const [action, id, item] of [
      ['stone', 'stone', 'stone'],
      ['mine', 'iron', 'iron'],
    ]) {
      const target = world.objects.find((o: any) => o.id === id);
      if (!target) continue; // Automatika již může surovinu získat.
      sim.setAction(people[0], action);
      sim.target(people[0], target); // Worker first visits storage for the required tool.
      run(action === 'mine' ? MINERAL_MAX * MINERAL_MINING_SECONDS + 150 : 100);
      const exhausted =
        action === 'mine'
          ? target.category === 'rocks'
          : !world.objects.some((o: any) => o.id === id);
      if ((sim.stock[item] ?? 0) < 3 || !exhausted)
        errors.push(
          `neuložená surovina ${item}: ${JSON.stringify({ stock: sim.stock, person: people[0], job: sim.jobs.get(people[0].id) })}`,
        );
    }
    sim.setAction(people[0], 'hunt');
    if (
      sim.target(
        people[0],
        world.objects.find((o: any) => o.id === 'wolf'),
      )
    )
      errors.push('lze lovit šelmu');
    sim.setAction(people[0], 'carry');
    if (!sim.assign(people[0], 'loot', '0', drops[0])) errors.push('nelze vyzvednout předměty');
    run(20);
    sim.setAction(people[0], 'auto');
    run(30);
    if (drops[0].items.length || sim.stock.gold !== 2)
      errors.push('předměty po smrti se neuložily');
    people.forEach((p: any) => sim.setAction(p, 'move'));
    const house = sim.place('house', 10, 8);
    sim.storages[0].items.wood = (sim.storages[0].items.wood ?? 0) + 2;
    sim.storages[0].items.stone = (sim.storages[0].items.stone ?? 0) + 1;
    sim.setAction(people[0], 'build');
    run(150);
    if (house.progress !== 1) errors.push('dům nedokončen');
    people.forEach((p: any) => sim.setAction(p, 'move'));
    if (!sim.enter(people[0], house) || !sim.enter(people[1], house) || sim.enter(people[2], house))
      errors.push('kapacita domu');
    run(20);
    if (
      !people[0].sheltered ||
      !people[1].sheltered ||
      people[2].sheltered ||
      !isProtected(people[0], people)
    )
      errors.push('úkryt nefunguje');
    sim.setAction(people[0], 'move');
    if (people[0].sheltered) errors.push('nelze opustit dům');
    return errors;
  });
  expect(errors).toEqual([]);
  await selectOnMap(page);
  await expect(page.locator('[data-action]')).toHaveCount(10);
  await expect(page.locator('[data-action=hunt]')).toHaveCount(0);
  await page.locator('[data-action=build]').click();
  await page.locator('#build-menu-button').click();
  await page.locator('[data-build-kind=warehouse]').click();
  await page.evaluate(() => {
    const s = (window as any).prduch,
      tile = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'warehouse'));
    s.cameras.main.setZoom(1).centerOn((tile.x - tile.y) * 40, (tile.x + tile.y) * 20 - 1660);
    return { x: tile.x, y: tile.y };
  });
  await page.waitForTimeout(100);
  const screen = await page.evaluate(() => {
    const s = (window as any).prduch,
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    return { x: r.x + c.width / 2, y: r.y + c.height / 2 };
  });
  await page.mouse.click(screen.x, screen.y);
  await expect(page.locator('#building-detail')).toBeVisible();
  expect(await page.evaluate(() => (window as any).prduch.settlement.buildings.length)).toBe(1);
});
