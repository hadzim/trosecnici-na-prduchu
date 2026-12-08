import { expect, test } from '@playwright/test';

test('pravé tažení mapy zachová výběr i rozkaz, krátké kliknutí zruší umisťování', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const before = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    s.selectPerson(s.people[0].id);
    let calls = 0;
    const command = s.commandAt.bind(s);
    s.commandAt = (x: number, y: number) => {
      calls++;
      return command(x, y);
    };
    (window as any).commandCalls = () => calls;
    return { selected: s.selectedPerson.id, action: s.people[0].action, path: s.people[0].path };
  });
  const box = (await page.locator('#game').boundingBox())!,
    start = { x: box.x + 450, y: box.y + 400 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(start.x + 100, start.y + 60, { steps: 8 });
  await expect(page.locator('#game')).toHaveClass(/dragging/);
  // Returning to the starting pixel still counts as a drag, not a command.
  await page.mouse.move(start.x, start.y, { steps: 8 });
  await page.mouse.up({ button: 'right' });
  await expect(page.locator('#game')).not.toHaveClass(/dragging/);
  const after = await page.evaluate(() => {
    const s = (window as any).prduch;
    return { selected: s.selectedPerson.id, action: s.people[0].action, path: s.people[0].path };
  });
  expect(after).toEqual(before);
  expect(await page.evaluate(() => (window as any).commandCalls())).toBe(0);
  await page.evaluate(() => {
    (window as any).prduch.startPlacement('house');
  });
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(start.x + 60, start.y, { steps: 6 });
  await page.mouse.up({ button: 'right' });
  expect(await page.evaluate(() => (window as any).prduch.placementKind)).toBe('house');
  await page.mouse.click(start.x, start.y, { button: 'right' });
  expect(await page.evaluate(() => (window as any).prduch.placementKind)).toBeNull();
  expect(await page.evaluate(() => (window as any).commandCalls())).toBe(0);
});

test('pravé tlačítko zadává cílenou práci a pohyb, levé pouze vybírá', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    s.people[0].inventory = [];
    s.selectPerson(s.people[0].id);
  });
  // Click actual opaque pixels of each resource, independent of camera placement.
  for (const [category, action, tool] of [
    ['trees', 'chop', 'axe'],
    ['rocks', 'stone', 'pickaxe'],
    ['minerals', 'mine', 'pickaxe'],
  ]) {
    const id = await page.evaluate((category) => {
      const s = (window as any).prduch,
        o = s.world.objects.find((o: any) => o.category === category);
      s.cameras.main.setZoom(1).centerOn((o.x - o.y) * 40, (o.x + o.y) * 20 - 1660 - 60);
      return o.id;
    }, category);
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
          if (s.pickObject(x, y)?.id === id && !s.pickPerson(x, y))
            return { x: x + r.x, y: y + r.y };
        }
      throw Error('Resource has no clickable pixel');
    }, id);
    await page.mouse.click(point.x, point.y);
    expect(
      await page.evaluate(() => {
        const s = (window as any).prduch;
        return s.settlement.jobs.size;
      }),
    ).toBe(0);
    await page.mouse.click(point.x, point.y, { button: 'right' });
    expect(await page.evaluate(() => (window as any).prduch.settlement.jobs.size)).toBe(0); // No selected person.
    await page.evaluate(() => {
      const s = (window as any).prduch;
      s.selectPerson(s.people[0].id);
    });
    await page.mouse.click(point.x, point.y, { button: 'right' });
    const result = await page.evaluate(() => {
      const s = (window as any).prduch,
        p = s.people[0];
      return {
        selected: s.selectedPerson?.id,
        action: p.action,
        job: s.settlement.jobs.get(p.id),
        target: s.settlement.resourceTargets.get(p.id),
      };
    });
    expect(result.selected).toBe('settler-0');
    expect(result.action).toBe(action);
    expect(result.target).toBe(id);
    expect(result.job.kind).toBe('tool');
    expect(result.job.tool).toBe(tool);
    await expect(page.locator('#person-detail')).toBeVisible();
    await page.evaluate(() => {
      const s = (window as any).prduch;
      s.stopPerson();
    });
  }
  await page.evaluate(() => {
    const s = (window as any).prduch,
      p = s.people[0];
    s.cameras.main.setZoom(1).centerOn((p.x - p.y) * 40, (p.x + p.y) * 20 - 1660);
  });
  await page.waitForTimeout(100);
  const { target, point } = await page.evaluate(async () => {
    const s = (window as any).prduch,
      p = s.people[0],
      { findPath } = await import('/src/settlers.ts' as string);
    const c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    for (const t of s.world.tiles) {
      if (findPath(s.world, s.blocked, p, t)?.length !== 2) continue;
      const x = c.width / 2 + ((t.x - t.y) * 40 - c.scrollX - c.width / 2) * c.zoom,
        y = c.height / 2 + ((t.x + t.y) * 20 - 1660 - c.scrollY - c.height / 2) * c.zoom;
      if (!s.pickObject(x, y))
        return { target: { x: t.x, y: t.y }, point: { x: x + r.x, y: y + r.y } };
    }
    throw Error('No empty destination');
  });
  await page.mouse.click(point.x, point.y, { button: 'right' });
  expect(
    await page.evaluate(() => {
      const s = (window as any).prduch;
      return s.people[0].path.at(-1);
    }),
  ).toEqual(target);
  expect(await page.evaluate(() => (window as any).prduch.people[0].action)).toBe('move');
});

test('zvolený vzdálenější strom zůstane cílem po vyzvednutí sekery', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const s = (window as any).prduch,
      { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string);
    const p = structuredClone(s.people[0]);
    Object.assign(p, { x: 2, y: 2, path: [], inventory: [], action: 'chop' });
    const objects = [
      { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 2, y: 1, variant: 0 },
      { id: 'near', kind: 'pine', category: 'trees', x: 3, y: 2, variant: 0 },
      { id: 'chosen', kind: 'oak', category: 'trees', x: 8, y: 5, variant: 0 },
    ];
    const tiles = Array.from({ length: 144 }, (_, i) => ({
      x: i % 12,
      y: Math.floor(i / 12),
      terrain: 'grass',
      variant: 0,
    }));
    const world = {
      objects,
      tiles,
      tileAt: (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y),
    };
    const sim = new Settlement(world, [p], new Set(objects.map((o) => `${o.x},${o.y}`)), []);
    sim.target(p, objects[2]);
    const first = structuredClone(sim.jobs.get(p.id));
    for (let i = 0; i < 500 && world.objects.some((o) => o.id === 'chosen'); i++) {
      sim.update(0.1);
      advanceSettler(p, 0.1);
    }
    return { first, remaining: world.objects.map((o) => o.id), inventory: p.inventory };
  });
  expect(result.first.kind).toBe('tool');
  expect(result.remaining).toContain('near');
  expect(result.remaining).not.toContain('chosen');
  expect(result.inventory).toContainEqual({ kind: 'axe', quantity: 1 });
});
