import { test, expect } from '@playwright/test';
import type { GameSave } from '../src/game-save';
test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    s.selectPerson(s.people[0].id);
  });
});

test('resource cursor hints match the commands executed by right click', async ({ page }) => {
  for (const [category, action, tool, label] of [
    ['trees', 'chop', 'axe', 'Pokácet strom'],
    ['rocks', 'stone', 'pickaxe', 'Vytěžit kámen'],
    ['minerals', 'mine', 'pickaxe', 'Vytěžit nerost'],
  ]) {
    const id = await page.evaluate(
      ({ category, tool }) => {
        const s = (window as any).prduch,
          o = s.world.objects.find((o: any) => o.category === category),
          p = s.selectedPerson;
        s.settlement.setAction(p, 'move');
        p.path = [];
        p.inventory = [{ kind: tool, quantity: 1 }];
        s.cameras.main.setZoom(1).centerOn((o.x - o.y) * 40, (o.x + o.y) * 20 - 1720);
        return o.id;
      },
      { category, tool },
    );
    await page.waitForTimeout(100);
    const point = await page.evaluate((id) => {
      const s = (window as any).prduch,
        c = s.cameras.main,
        sprite = s.sprites.get(id),
        r = s.game.canvas.getBoundingClientRect();
      for (let dy = 100; dy > 20; dy -= 3)
        for (let dx = -24; dx <= 24; dx += 3) {
          const x = c.width / 2 + (sprite.x + dx - c.scrollX - c.width / 2) * c.zoom,
            y = c.height / 2 + (sprite.y - dy - c.scrollY - c.height / 2) * c.zoom;
          if (s.pickObject(x, y)?.id === id && s.pickDrop(x, y) === null)
            return { x: x + r.x, y: y + r.y };
        }
      throw Error('Missing target pixel');
    }, id);
    await page.mouse.move(point.x, point.y);
    await expect(page.locator('#hover-label')).toBeVisible();
    await expect(page.locator('#hover-label strong')).toHaveText(label);
    await expect(page.locator('#hover-label')).toHaveAttribute('data-command', action);
    await expect(page.locator('#hover-label')).toHaveAttribute('data-available', 'true');
    expect(await page.evaluate(() => (window as any).prduch.settlement.jobs.size)).toBe(0);
    await page.mouse.click(point.x, point.y, { button: 'right' });
    const result = await page.evaluate(() => {
      const s = (window as any).prduch;
      return {
        action: s.selectedPerson.action,
        target: s.settlement.jobs.get(s.selectedPerson.id)?.target,
      };
    });
    expect(result).toEqual({ action, target: id });
  }
});

test('tower cursor checks bows, occupancy and drag suppression without assigning orders on hover', async ({
  page,
}) => {
  const point = await page.evaluate(() => {
    const s = (window as any).prduch,
      b = { id: 'hint-tower', kind: 'tower', x: 30, y: 30, progress: 1, materials: {} };
    s.settlement.buildings.push(b);
    s.pickDrop = () => null;
    s.pickObject = () => null;
    s.pickBuilding = () => b;
    s.selectedPerson.inventory = [];
    s.settlement.setAction(s.selectedPerson, 'move');
    s.selectedPerson.path = [];
    const r = s.game.canvas.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(point.x, point.y);
  await expect(page.locator('#hover-label strong')).toHaveText('Obsadit věž');
  await expect(page.locator('#hover-label')).toHaveAttribute('data-available', 'false');
  await expect(page.locator('#hover-label')).toContainText('luk');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.selectedPerson.inventory = [{ kind: 'bow', quantity: 1 }];
    s.update(s.nextCursorUpdate + 1, 0);
  });
  await expect(page.locator('#hover-label')).toHaveAttribute('data-available', 'true');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.people[1].tower = 'hint-tower';
    s.people[1].inventory = [{ kind: 'bow', quantity: 1 }];
    s.update(s.nextCursorUpdate + 1, 0);
  });
  await expect(page.locator('#hover-label')).toHaveAttribute('data-available', 'false');
  await expect(page.locator('#hover-label')).toContainText('obsazená');
  expect(await page.evaluate(() => (window as any).prduch.settlement.jobs.size)).toBe(0);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(point.x + 40, point.y + 15, { steps: 4 });
  await expect(page.locator('#hover-label')).toBeHidden();
  await page.mouse.up({ button: 'right' });
  await page.mouse.move(point.x, point.y);
  await expect(page.locator('#hover-label')).toBeVisible();
  await page.evaluate(() => (window as any).prduch.startPlacement('house'));
  await expect(page.locator('#hover-label')).toBeHidden();
  await page.mouse.move(10, 10);
  await expect(page.locator('#hover-label')).toBeHidden();
});

for (const [category, label] of [
  ['predators', 'Ulovit šelmu'],
  ['animals', 'Ulovit zvíře'],
] as const) {
  test(`right-click hunts wild ${category} with a bow and leaves meat on the ground`, async ({
    page,
  }) => {
    const { point, id } = await page.evaluate((category) => {
      const s = (window as any).prduch;
      const animal = s.world.objects.find((o: any) =>
        category === 'animals' ? o.kind === 'sheep' : o.category === category,
      );
      const person = s.selectedPerson;
      s.settlement.setAction(person, 'move');
      Object.assign(person, {
        x: Math.round(animal.x) - 3,
        y: Math.round(animal.y),
        inventory: [],
      });
      animal.health = 60;
      s.pickDrop = () => null;
      s.pickBuilding = () => undefined;
      s.pickObject = () => animal;
      const r = s.game.canvas.getBoundingClientRect();
      return { point: { x: r.x + r.width / 2, y: r.y + r.height / 2 }, id: animal.id };
    }, category);
    const hint = page.locator('#hover-label');
    await page.mouse.move(point.x, point.y);
    await expect(hint).toHaveAttribute('data-command', 'hunt');
    await expect(hint).toContainText(label);
    await expect(hint).toHaveAttribute('data-available', 'false');
    await page.mouse.click(point.x, point.y, { button: 'right' });
    await expect(page.locator('#toast')).toContainText('musí mít v ruce luk');
    expect(await page.evaluate(() => (window as any).prduch.settlement.jobs.size)).toBe(0);

    await page.evaluate(() => {
      (window as any).prduch.selectedPerson.inventory = [{ kind: 'bow', quantity: 1 }];
    });
    if (category === 'animals') {
      await page.locator('[data-action=catch]').click();
      await page.mouse.move(point.x + 1, point.y);
      await expect(hint).toHaveAttribute('data-command', 'catch');
      await page.locator('[data-action=move]').click();
    }
    await page.mouse.move(point.x + 1, point.y);
    await expect(hint).toHaveAttribute('data-available', 'true');
    await page.mouse.click(point.x, point.y, { button: 'right' });
    expect(
      await page.evaluate(async () => {
        const { parseSave } = await import('/src/game-save.ts' as string);
        const s = (window as any).prduch;
        const saved: GameSave = parseSave(JSON.stringify(s.snapshot()));
        return saved.settlement.jobs.find(([id]) => id === s.selectedPerson.id)?.[1];
      }),
    ).toMatchObject({ kind: 'hunt', target: id });

    const result = await page.evaluate((id) => {
      const s = (window as any).prduch;
      const target = s.world.objects.find((object: any) => object.id === id);
      s.pickObject = () => s.world.objects.find((object: any) => object.id === id) ?? null;
      for (let frame = 1; frame <= 20; frame++) s.update(frame * 50, 50);
      const healthAfterFirstShot = target.health;
      for (let frame = 21; frame <= 40; frame++) s.update(frame * 50, 50);
      return {
        healthAfterFirstShot,
        exists: s.world.objects.some((object: any) => object.id === id),
        spriteExists: s.sprites.has(id),
        jobExists: s.settlement.jobs.has(s.selectedPerson.id),
        drops: s.deathSites
          .filter((site: any) => site.ownerId === id)
          .flatMap((site: any) => site.items),
      };
    }, id);
    expect(result).toEqual({
      healthAfterFirstShot: 30,
      exists: false,
      spriteExists: false,
      jobExists: false,
      drops: [{ kind: 'meat', quantity: 3 }],
    });
  });
}

test('right-click edits terrain in spade mode and a saved island restores the changed shore', async ({
  page,
}) => {
  const { tile, point } = await page.evaluate(async () => {
    const { toWorld } = await import('/src/world.ts' as string);
    const s = (window as any).prduch;
    const tile = s.world.tiles.find(
      (tile: any) =>
        tile.terrain === 'grass' &&
        s.settlement.terrainChangeAt(tile) &&
        s.world.tileAt(tile.x - 1, tile.y)?.terrain === 'grass' &&
        !s.blocked.has(`${tile.x - 1},${tile.y}`),
    );
    Object.assign(s.selectedPerson, {
      x: tile.x - 1,
      y: tile.y,
      inventory: [{ kind: 'spade', quantity: 1 }],
    });
    const worldPoint = toWorld(tile.x, tile.y);
    const camera = s.cameras.main;
    camera.setZoom(1).centerOn(worldPoint.x, worldPoint.y).preRender();
    const rect = s.game.canvas.getBoundingClientRect();
    return {
      tile: { x: tile.x, y: tile.y },
      point: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
    };
  });
  await page.locator('[data-action=terrain]').click();
  await page.mouse.move(point.x, point.y);
  const hint = page.locator('#hover-label');
  await expect(hint).toHaveAttribute('data-command', 'terrain');
  await expect(hint).toContainText('Vyhloubit mělkou vodu');
  await page.mouse.click(point.x, point.y, { button: 'right' });
  const result = await page.evaluate(async (tile) => {
    const { parseSave } = await import('/src/game-save.ts' as string);
    const { days } = await import('/src/game-time.ts' as string);
    const s = (window as any).prduch;
    const pending: GameSave = parseSave(JSON.stringify(s.snapshot()));
    const job = pending.settlement.jobs.find(([id]) => id === s.selectedPerson.id)?.[1];
    s.simulation.advanceSettlement(days(1), true);
    s.update(100, 0);
    const terrain = s.world.tileAt(tile.x, tile.y).terrain;
    const redrawn = s.renderedTerrainRevision > 0;
    const saved: GameSave = parseSave(JSON.stringify(s.snapshot()));
    s.loadIsland(saved.seed, saved);
    return { job: job?.kind, terrain, redrawn, restored: s.world.tileAt(tile.x, tile.y).terrain };
  }, tile);
  expect(result).toEqual({
    job: 'terrain',
    terrain: 'shallows',
    redrawn: true,
    restored: 'shallows',
  });
});
