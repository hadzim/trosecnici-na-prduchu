import { test, expect } from '@playwright/test';

test('map, four different crew members, finished village and save', async ({ page }) => {
  await page.goto('/');
  await page.locator('#start-campaign').click();
  await expect(page.locator('[data-mission]')).toHaveCount(8);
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
  await expect(page.locator('#campaign-objective a')).toContainText('Děla na obzoru');
  await expect(page.locator('#campaign-objective a')).toHaveAttribute('href', '?vyprava=8');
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

for (const [id, kind, product, inputs] of [
  [5, 'smithy', 'poisonArrow', { wood: 1, poison: 1 }],
  [6, 'tailor', 'quiver', { snakeSkin: 1 }],
] as const) {
  test(
    'mission ' + id + ' can be launched, gather a resource and order ' + product,
    async ({ page }) => {
      await page.goto('/?vyprava=' + id);
      await expect(page.locator('[data-mission="' + id + '"]')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      for (const hero of [0, 2, 7, 9]) await page.locator('[data-crew="' + hero + '"]').click();
      await page.locator('#embark').click();
      await page.waitForSelector('[data-ready=true]', { timeout: 40000 });
      await page.evaluate(() => {
        (window as any).prduch.scene.pause();
      });
      await page.locator('[data-find-kind]').click();
      await page.locator('[data-guardian]').first().click();
      const got = await page.evaluate(
        async ({ kind, inputs, id }) => {
          const s = (window as any).prduch,
            st = s.settlement;
          for (let i = 0; i < 350; i++) {
            st.update(0.25, false);
            s.people.forEach((p: any) => s.simulation.advancePerson(p, 0.25));
          }
          const { inventoryTotals } = await import('/src/inventory.ts' as string);
          const stock = inventoryTotals(s.people, st.storages, s.deathSites, st.buildings);
          const tile = s.world.tiles.find((t: any) => st.canPlace(t.x, t.y, kind));
          const b = st.place(kind, tile.x, tile.y);
          b.progress = 1;
          st.update(0, false);
          st.storages.find((store: any) => store.id === b.id).items = inputs;
          s.drawSettlement();
          s.inspectBuilding(b);
          return stock[id === 5 ? 'poison' : 'snakeSkin']?.total;
        },
        { kind, inputs, id },
      );
      expect(got).toBeGreaterThan(0);
      await page.locator('[data-produce="' + product + '"]').click();
      await expect(page.locator('#campaign-objective a')).toHaveCount(0);
      await page.evaluate(async () => {
        const s = (window as any).prduch;
        s.settlement.update(20, false);
        s.hooks.settlement(s.settlement);
        const { parseSave } = await import('/src/game-save.ts' as string);
        parseSave(JSON.stringify(s.snapshot()));
      });
      await expect(page.locator('#campaign-objective a')).toHaveAttribute(
        'href',
        '?vyprava=' + (id + 1),
      );
    },
  );
}
test('ice island ends only after all enemies and restores the friendly bear and used ammunition', async ({
  page,
}) => {
  await page.goto('/?mapa=2412&kampan=1&mise=7&parta=0,1,2,3');
  await page.waitForSelector('[data-ready=true]', { timeout: 40000 });
  await page.evaluate(() => {
    (window as any).prduch.scene.pause();
  });
  for (const [index, kind] of ['bandit', 'bandit', 'bandit', 'polarBear', 'wizard'].entries()) {
    await page.locator('[data-find-kind="' + kind + '"]').click();
    await expect(page.locator('#object-detail')).not.toContainText('Březost');
    if (kind === 'wizard') {
      await expect(page.locator('#campaign-objective a')).toHaveCount(0);
      for (let i = 0; i < 4; i++) await page.locator('[data-guardian]').nth(i).click();
    } else await page.locator('[data-guardian]').nth(index).click();
    if (index < 3) continue;
    await page.evaluate(() => {
      const s = (window as any).prduch;
      for (let i = 0; i < 500; i++) {
        s.settlement.update(0.2, false);
        s.people.forEach((p: any) => s.simulation.advancePerson(p, 0.2));
        s.wildlife.update(0.2);
      }
      s.hooks.settlement(s.settlement);
    });
  }
  await expect(page.locator('#campaign-objective a')).toHaveAttribute('href', '?vyprava=');
  await page.locator('#map-info-button').click();
  await page.locator('#save-game').click();
  await page.locator('#back-to-start').click();
  await page.locator('#continue-game').click();
  await expect(page.locator('#campaign-objective')).toContainText('Kouzlo je zlomené', {
    timeout: 40000,
  });
  const state = await page.evaluate(() => {
    const s = (window as any).prduch;
    return [
      s.people
        .flatMap((p: any) => p.equipment)
        .filter((i: any) => i.kind === 'poisonArrow')
        .reduce((n: number, i: any) => n + i.quantity, 0),
      !!s.world.objects.find((o: any) => o.kind === 'polarBear')?.tamedBy,
      s.settlement.iceEnemies.length,
    ];
  });
  expect(state).toEqual([12, true, 0]);
});
