import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
  });
});

test('kalendář má sedmidenní týdny a čtyřtýdenní měsíce, odhady používají správné české jednotky', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { days, formatDate, formatDuration } = await import('/src/game-time.ts' as string);
    return {
      dates: [0, 6, 7, 27, 28, 37].map((d) => formatDate(days(d))),
      durations: [0, 1, 2, 5, 7, 14, 15, 21, 28, 56, 84, 85, 140].map((d) =>
        formatDuration(days(d)),
      ),
      partial: formatDuration(1),
    };
  });
  expect(result.dates).toEqual([
    '1. měsíc, 1. týden, 1. den',
    '1. měsíc, 1. týden, 7. den',
    '1. měsíc, 2. týden, 1. den',
    '1. měsíc, 4. týden, 7. den',
    '2. měsíc, 1. týden, 1. den',
    '2. měsíc, 2. týden, 3. den',
  ]);
  expect(result.durations).toEqual([
    '0 dní',
    '1 den',
    '2 dny',
    '5 dní',
    '1 týden',
    '2 týdny',
    'víc než 2 týdny',
    '3 týdny',
    '1 měsíc',
    '2 měsíce',
    '3 měsíce',
    'víc než 3 měsíce',
    '5 měsíců',
  ]);
  expect(result.partial).toBe('1 den');
});

test('horní lišta zobrazuje postupující herní datum a nová mapa začne prvním dnem', async ({
  page,
}) => {
  await expect(page.locator('#game-date')).toHaveText('1. měsíc, 1. týden, 1. den');
  const elapsed = await page.evaluate(async () => {
    const { days } = await import('/src/game-time.ts' as string),
      s = (window as any).prduch;
    s.calendar.advance(days(37));
    s.update(1000, 50);
    return s.calendar.elapsed;
  });
  expect(elapsed).toBeGreaterThan(37 * 15);
  await expect(page.locator('#game-date')).toHaveText('2. měsíc, 2. týden, 3. den');
  await page.setViewportSize({ width: 390, height: 667 });
  await expect(page.locator('#game-date')).toBeInViewport();
  expect(await page.locator('.topbar').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.evaluate(() => (window as any).prduch.loadIsland(2407));
  await expect(page.locator('#game-date')).toHaveText('1. měsíc, 1. týden, 1. den');
});

test('rychlost u pauzy zrychluje kalendář, pohyb i výrobu až pětkrát', async ({ page }) => {
  const speed = page.locator('#game-speed');
  await expect(speed).toHaveText('1×');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.setMotion(false);
    const tile = scene.world.tiles.find(
      (tile: { x: number; y: number; terrain: string }) =>
        tile.terrain === 'grass' && scene.world.tileAt(tile.x + 1, tile.y)?.terrain === 'grass',
    );
    Object.assign(scene.people[0], {
      x: tile.x,
      y: tile.y,
      path: [{ x: tile.x + 1, y: tile.y }],
      inventory: [],
      action: 'move',
    });
    scene.settlement.buildings.push({
      id: 'speed-test-workshop',
      kind: 'toolshop',
      x: 10,
      y: 10,
      progress: 1,
      materials: {},
      production: [{ item: 'axe', remaining: 15 }],
    });
  });
  const advance = () =>
    page.evaluate(() => {
      const scene = (window as any).prduch;
      const person = scene.people[0];
      const [order] = scene.settlement.buildings.at(-1).production;
      const before = [scene.calendar.elapsed, person.x, order.remaining, scene.wildlife.time];
      scene.update(performance.now(), 50);
      return [
        scene.calendar.elapsed - before[0],
        person.x - before[1],
        before[2] - order.remaining,
        scene.wildlife.time - before[3],
      ];
    });
  const normal = await advance();
  expect(normal[0]).toBeCloseTo(0.05, 8);
  expect(normal[1]).toBeGreaterThan(0);
  expect(normal[2]).toBeCloseTo(0.05, 8);
  expect(normal[3]).toBeCloseTo(0.05, 8);
  for (const multiplier of [2, 3, 4, 5]) {
    await speed.click();
    await expect(speed).toHaveText(`${multiplier}×`);
  }
  const fast = await advance();
  for (const [i, elapsed] of normal.entries()) expect(fast[i]).toBeCloseTo(elapsed * 5, 8);

  const pause = page.getByRole('button', { name: 'Pozastavit hru' });
  await pause.click();
  await expect(page.getByRole('button', { name: 'Pokračovat ve hře' })).toBeVisible();
  expect(await advance()).toEqual([0, 0, 0, 0]);
  await speed.click();
  await expect(speed).toHaveText('1×');
  expect(await advance()).toEqual([0, 0, 0, 0]);
  await page.getByRole('button', { name: 'Pokračovat ve hře' }).click();
  expect((await advance())[0]).toBeCloseTo(0.05, 8);
  await page.setViewportSize({ width: 390, height: 667 });
  await expect(speed).toBeInViewport();
});

test('rození a dospívání používají nové dny a výroba nezobrazuje sekundy', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const time = await import('/src/game-time.ts' as string),
      { RECIPES } = await import('/src/production.ts' as string),
      { MINERAL_MINING_SECONDS } = await import('/src/minerals.ts' as string);
    return {
      gestation: time.GESTATION,
      juvenile: time.JUVENILE,
      rest: time.POSTPARTUM,
      mining: MINERAL_MINING_SECONDS,
      recipes: Object.values(RECIPES).map((r: any) => r.seconds),
    };
  });
  expect(r.gestation).toBe(180);
  expect(r.juvenile).toBe(360);
  expect(r.rest).toBe(300);
  expect(r.mining).toBe(15);
  expect(r.recipes.every((s) => s >= 15 && s % 15 === 0)).toBe(true);
  await page.evaluate(() => {
    const s = (window as any).prduch,
      b = { id: 'test-shop', kind: 'toolshop', x: 10, y: 10, progress: 1, materials: {} };
    s.settlement.buildings.push(b);
    s.settlement.update(0);
    s.inspectBuilding(b);
  });
  await expect(page.locator('.production-row:has([data-produce=axe])')).toContainText('1 den');
  await expect(page.locator('.production-row:has([data-produce=pickaxe])')).toContainText('2 dny');
  await expect(page.locator('#building-detail')).not.toContainText(/d+ s/);
});

test('mládě se narodí po dvanácti dnech a skutečně dospívá dvacet čtyři dní', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { GESTATION, JUVENILE, POSTPARTUM } = await import('/src/game-time.ts' as string),
      { isJuvenile } = await import('/src/wildlife.ts' as string);
    const s = (window as any).prduch,
      sim = s.wildlife,
      mother = sim.agents.find((a: any) => a.object.kind === 'sheep' && a.object.sex === 'female'),
      father = sim.agents.find((a: any) => a.object.kind === 'sheep' && a.object.sex === 'male');
    const tile = s.world.tiles.find(
      (t: any) =>
        t.terrain === 'grass' &&
        !s.blocked.has(`${t.x},${t.y}`) &&
        s.world.tileAt(t.x + 1, t.y)?.terrain === 'grass' &&
        !s.blocked.has(`${t.x + 1},${t.y}`),
    );
    for (const [i, a] of [mother, father].entries()) {
      Object.assign(a, {
        path: [],
        state: 'wandering',
        targetId: null,
        think: 1000,
        hearts: 0,
        eating: 0,
        sleeping: 0,
        grazing: 0,
        drinking: 0,
        breedingCooldown: 0,
        pregnancy: null,
        hunger: 0,
        thirst: 0,
        fatigue: 0,
        fear: 0,
      });
      Object.assign(a.object, { x: tile.x + i, y: tile.y, age: JUVENILE });
    }
    sim.agents = [mother, father];
    sim.immigrate = () => {};
    sim.update(0.01);
    const conceived = mother.pregnancy;
    sim.update(60);
    const early = sim.agents.filter((a: any) => a.object.motherId === mother.object.id).length;
    for (const a of sim.agents) {
      a.hunger = 0;
      a.thirst = 0;
      a.fatigue = 0;
    }
    sim.update(GESTATION - 60);
    const baby = sim.agents.find((a: any) => a.object.motherId === mother.object.id),
      rest = mother.breedingCooldown;
    if (!baby) return { conceived, early, born: false };
    const family = [mother, father, baby];
    const grow = (seconds: number) => {
      for (let i = 0; i < seconds / 10; i++) {
        sim.agents = family;
        for (const a of family) {
          a.hunger = 0;
          a.thirst = 0;
          a.fatigue = 0;
        }
        sim.update(10);
      }
    };
    grow(120);
    const stillYoung = isJuvenile(baby.object);
    grow(JUVENILE - 120);
    return {
      conceived,
      early,
      born: true,
      rest,
      expectedRest: POSTPARTUM,
      stillYoung,
      adult: !isJuvenile(baby.object),
    };
  });
  expect(r.conceived).toBe(180);
  expect(r.early).toBe(0);
  expect(r.born).toBe(true);
  expect(r.rest).toBe(r.expectedRest);
  expect(r.stillYoung).toBe(true);
  expect(r.adult).toBe(true);
});
