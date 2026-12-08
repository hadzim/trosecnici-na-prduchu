import { expect, test } from '@playwright/test';

test('šelmy loví zvířata, ohrožují samotáře a respektují živé skupiny', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const failures = await page.evaluate(async () => {
    const { WildlifeSimulation, isProtected } = await import('/src/wildlife.ts' as string);
    const { generateWorld, MAP_SIZE } = await import('/src/world.ts' as string);
    const failures: string[] = [];
    const template = structuredClone((window as any).prduch.people[0]);
    const person = (id: string, x: number, y: number) => ({
      ...structuredClone(template),
      id,
      x,
      y,
      health: 100,
      path: [],
    });
    const make = (kind: string, people: any[], prey = false, cage = false, water = false) => {
      const tiles = Array.from({ length: 144 }, (_, i) => ({
        x: i % 12,
        y: Math.floor(i / 12),
        terrain: water && i % 12 === 5 ? 'sea' : 'grass',
        variant: 0,
      }));
      const hunter = { id: kind, kind, category: 'predators', x: 2, y: 2, variant: 0 };
      const sheep = { id: 'sheep', kind: 'sheep', category: 'animals', x: 3, y: 2, variant: 0 };
      const world = {
        seed: 1,
        tiles,
        objects: prey ? [hunter, sheep] : [hunter],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 12 && y < 12 ? tiles[y * 12 + x] : undefined,
      };
      const blocked = new Set<string>(
        cage
          ? tiles
              .filter((t) => !(t.y === 2 && (t.x === 2 || t.x === 3)))
              .map((t) => `${t.x},${t.y}`)
          : [],
      );
      return { world, simulation: new WildlifeSimulation(world, people, blocked) };
    };
    const run = (simulation: any, seconds: number) => {
      const events = [];
      for (let i = 0; i < seconds * 20; i++) events.push(...simulation.update(0.05));
      return events;
    };
    for (const kind of ['wolf', 'bear', 'tiger', 'jaguar']) {
      const alone = person('alone', 3, 2);
      const isolated = make(kind, [alone]);
      const events = run(isolated.simulation, 20);
      if (alone.health !== 0 || !events.some((e) => e.type === 'died'))
        failures.push(`${kind}: samotář bez újmy`);
      const a = person('a', 3, 2),
        b = person('b', 3, 3);
      const group = make(kind, [a, b]);
      run(group.simulation, 20);
      if (a.health !== 100 || b.health !== 100) failures.push(`${kind}: napadená skupina`);
      const hunt = make(kind, [], true, true);
      const eaten = run(hunt.simulation, 4);
      if (
        !eaten.some((e) => e.type === 'eaten') ||
        hunt.world.objects.some((o: any) => o.id === 'sheep') ||
        hunt.simulation.agents.some((a: any) => a.object.id === 'sheep')
      )
        failures.push(`${kind}: kořist zůstala na mapě`);
      if (hunt.simulation.agents[0].state !== 'eating') failures.push(`${kind}: nežere po lovu`);
    }
    const a = person('a', 3, 2),
      buddy = person('b', 10, 10);
    const rescue = make('wolf', [a, buddy]);
    run(rescue.simulation, 1);
    if (a.health === 100) failures.push('vlk nezačal útok');
    buddy.x = 3;
    buddy.y = 3;
    const health = a.health;
    run(rescue.simulation, 10);
    if (a.health !== health || buddy.health !== 100)
      failures.push('příchod posily nezastavil útok');
    buddy.health = 0;
    if (isProtected(a, [a, buddy])) failures.push('mrtvý člověk chrání skupinu');
    buddy.health = 100;
    buddy.x = 8;
    buddy.y = 8;
    if (isProtected(a, [a, buddy])) failures.push('vzdálený člověk chrání skupinu');
    const acrossWater = person('across', 8, 2);
    const barrier = make('tiger', [acrossWater], false, false, true);
    run(barrier.simulation, 20);
    if (
      acrossWater.health !== 100 ||
      barrier.simulation.agents.some((agent: any) => agent.object.x >= 5)
    )
      failures.push('šelma přešla přes vodu');
    const generated = generateWorld(2406);
    const land = generated.tiles.filter(
      (t: any) => t.terrain === 'grass' || t.terrain === 'sand',
    ).length;
    if (MAP_SIZE !== 84 || generated.tiles.length !== 7056 || land < 3100 || land > 3800)
      failures.push('nesprávná plocha ostrova');
    const scene = (window as any).prduch;
    scene.people[0].health = 0;
    scene.selectPerson(scene.people[0].id);
    if (scene.movePerson(20, 20)) failures.push('mrtvý člověk přijímá rozkaz');
    if (scene.terrainImages.some((image: any) => image.width > 2048 || image.height > 2048))
      failures.push('příliš velká textura pro mobil');
    return failures;
  });
  expect(failures).toEqual([]);
  await expect(page.locator('#person-health')).toContainText('100 / 100');
  await expect(page.locator('#give-move')).toBeEnabled();
});

test('smrt vrací člověka k lodi a zachová jeho budoucí předměty na místě úmrtí', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const expected = await page.evaluate(() => {
    const scene = (window as any).prduch,
      person = scene.people[0];
    scene.setMotion(true);
    scene.selectPerson(person.id);
    person.x = 40.25;
    person.y = 40;
    person.inventory = [{ kind: 'wood', quantity: 3 }];
    person.path = [{ x: 41, y: 40 }];
    person.health = 0;
    return { spawn: person.spawn, id: person.id };
  });
  await expect
    .poll(async () => page.evaluate(() => (window as any).prduch.people[0].health))
    .toBe(100);
  const result = await page.evaluate(() => {
    const scene = (window as any).prduch,
      person = scene.people[0];
    return {
      x: person.x,
      y: person.y,
      inventory: person.inventory,
      path: person.path,
      sites: scene.deathSites,
    };
  });
  expect(result).toEqual({
    ...expected.spawn,
    inventory: [],
    path: [],
    sites: [{ ownerId: expected.id, x: 40.25, y: 40, items: [{ kind: 'wood', quantity: 3 }] }],
  });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as any).prduch.deathSites.length)).toBe(1);
  await expect(page.locator('#give-move')).toBeEnabled();
  // A second death produces a distinct record, without restoring the previous possessions.
  await page.evaluate(() => {
    const p = (window as any).prduch.people[0];
    p.x = 42;
    p.y = 40;
    p.health = 0;
  });
  await expect
    .poll(async () => page.evaluate(() => (window as any).prduch.deathSites.length))
    .toBe(2);
  expect(await page.evaluate(() => (window as any).prduch.deathSites[1].items)).toEqual([]);
  await page.locator('#map-info-button').click();
  await page.locator('#new-island').click();
  expect(await page.evaluate(() => (window as any).prduch.deathSites)).toEqual([]);
});
