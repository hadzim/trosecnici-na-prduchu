import { expect, test, type Page } from '@playwright/test';

async function openMap(page: Page) {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
}
async function camera(page: Page) {
  return page.evaluate(() => {
    const scene = (window as any).prduch;
    const camera = scene.cameras.main;
    return { x: camera.scrollX, y: camera.scrollY, zoom: camera.zoom };
  });
}
async function clickWreck(page: Page) {
  const point = await page.evaluate(() => {
    const scene = (window as any).prduch;
    const object = scene.world.objects.find((object: any) => object.kind === 'wreck');
    const sprite = scene.sprites.get(object.id);
    const camera = scene.cameras.main;
    const rect = scene.game.canvas.getBoundingClientRect();
    return { x: rect.x + camera.width / 2 + (sprite.x - camera.scrollX - camera.width / 2) * camera.zoom, y: rect.y + camera.height / 2 + (sprite.y - 60 - camera.scrollY - camera.height / 2) * camera.zoom, coordinate: `[${object.x + 1}, ${object.y + 1}]` };
  });
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#selection-content h4')).toHaveText('Ztroskotaná loď');
  await expect(page.locator('#selection-coordinate')).toHaveText(point.coordinate);
}

test('mapa se načte bez chyb a funguje i bez externích služeb', async ({ page }) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    if (!route.request().url().startsWith('http://localhost:5173')) { external.push(route.request().url()); return route.abort(); }
    return route.continue();
  });
  await openMap(page);
  await expect(page.locator('#seed-label')).toHaveText('#2406');
  await expect(page.locator('.layer')).toHaveCount(6);
  await expect(page.locator('#object-total')).toContainText('objevů');
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('výběr objektu a filtry mění skutečnou mapu', async ({ page }) => {
  await openMap(page);
  await clickWreck(page);
  await page.locator('[data-layer=trees]').click();
  expect(await page.evaluate(() => {
    const scene = (window as any).prduch;
    return scene.world.objects.filter((object: any) => object.category === 'trees').every((object: any) => !scene.sprites.get(object.id).visible);
  })).toBe(true);
  await page.locator('[data-layer=trees]').click();
  expect(await page.evaluate(() => {
    const scene = (window as any).prduch;
    return scene.world.objects.filter((object: any) => object.category === 'trees').every((object: any) => scene.sprites.get(object.id).visible);
  })).toBe(true);
});

test('tažení, kolečko, klávesnice a přehledová mapka ovládají kameru', async ({ page }) => {
  await openMap(page);
  const initial = await camera(page);
  const box = (await page.locator('#game').boundingBox())!;
  await page.mouse.move(box.x + 350, box.y + 350);
  await page.mouse.down();
  await page.mouse.move(box.x + 450, box.y + 400, { steps: 8 });
  await page.mouse.up();
  const panned = await camera(page);
  expect(panned.x).toBeLessThan(initial.x - 50);
  expect(panned.y).toBeLessThan(initial.y - 30);
  await expect(page.locator('#selection-content h4')).toHaveCount(0);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await camera(page)).zoom).toBeGreaterThan(initial.zoom);
  await page.locator('#fit-map').click();
  expect((await camera(page)).zoom).toBeCloseTo(initial.zoom, 4);
  await page.locator('#game').focus();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(180);
  await page.keyboard.up('ArrowRight');
  expect((await camera(page)).x).toBeGreaterThan(initial.x + 30);
  await page.locator('#minimap').click({ position: { x: 120, y: 40 } });
  const minimap = await camera(page);
  expect(minimap.y).not.toBeCloseTo(initial.y, 0);
  await page.keyboard.press('Home');
  await expect(page.locator('#zoom-label')).toHaveText('100 %');
  await page.locator('#toggle-grid').click();
  expect(await page.evaluate(() => (window as any).prduch.grid.visible)).toBe(true);
});

test('nový ostrov má vlastní adresu a Zpět vrátí původní mapu', async ({ page }) => {
  await openMap(page);
  const original = await page.evaluate(() => (window as any).prduch.world.objects.map((object: any) => object.id));
  await page.locator('#new-island').click();
  await expect(page.locator('#seed-label')).not.toHaveText('#2406');
  const newLabel = await page.locator('#seed-label').textContent();
  await page.reload();
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#seed-label')).toHaveText(newLabel!);
  await page.goBack();
  await expect(page.locator('#seed-label')).toHaveText('#2406');
  expect(await page.evaluate(() => (window as any).prduch.world.objects.map((object: any) => object.id))).toEqual(original);
});

test('pauza zastaví zvířata i moře a nápověda se dá zavřít', async ({ page }) => {
  await openMap(page);
  await page.locator('#toggle-motion').click();
  const state = await page.evaluate(() => JSON.stringify({ objects: (window as any).prduch.world.objects, time: (window as any).prduch.simulationTime }));
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => JSON.stringify({ objects: (window as any).prduch.world.objects, time: (window as any).prduch.simulationTime }))).toEqual(state);
  await page.locator('#toggle-motion').click();
  await expect.poll(async () => page.evaluate(() => (window as any).prduch.simulationTime)).toBeGreaterThan(JSON.parse(state).time);
  await page.locator('#help-button').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('každá mapa má všechny suroviny a zvířata na souši', async ({ page }) => {
  await openMap(page);
  const result = await page.evaluate(async () => {
    const { generateWorld } = await import('/src/world.ts' as string);
    const problems: string[] = [];
    for (const seed of [1, 2, 7, 42, 2406, 12345, 654321, 999999]) {
      const world = generateWorld(seed);
      for (const kind of ['pine', 'oak', 'berries', 'stone', 'iron', 'coal', 'gold', 'sheep', 'boar', 'deer', 'wreck', 'wolf', 'bear', 'tiger', 'jaguar']) {
        if (!world.objects.some((object: any) => object.kind === kind)) problems.push(`${seed}: chybí ${kind}`);
      }
      for (const object of world.objects) {
        const terrain = world.tileAt(object.x, object.y)?.terrain;
        if (object.kind === 'wreck' ? terrain !== 'sand' : terrain !== 'grass') problems.push(`${seed}: objekt ve vodě`);
      }
      if (new Set(world.objects.map((object: any) => `${object.x},${object.y}`)).size !== world.objects.length) problems.push(`${seed}: překryté objekty`);
      if (JSON.stringify(world.tiles) !== JSON.stringify(generateWorld(seed).tiles)) problems.push(`${seed}: nestálý terén`);
    }
    return problems;
  });
  expect(result).toEqual([]);
});

test('mobilní deník, dotykový posun a přiblížení dvěma prsty', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await openMap(page);
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  await page.locator('#menu-toggle').tap();
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  await page.locator('#people-tab').tap();
  await expect(page.locator('#people-panel')).toBeVisible();
  await page.locator('#sidebar-scrim').tap({ position: { x: 340, y: 300 } });
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  await expect(page.locator('#sidebar')).not.toBeInViewport();
  const cdp = await context.newCDPSession(page);
  const initial = await camera(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 120, y: 400 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 160, y: 440 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await camera(page)).x).toBeLessThan(initial.x);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 130, y: 450, id: 1 }, { x: 230, y: 450, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 90, y: 450, id: 1 }, { x: 270, y: 450, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await camera(page)).zoom).toBeGreaterThan(initial.zoom * 1.4);
  await page.locator('#fit-map').tap();
  await clickWreck(page);
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await context.close();
});

test('pět trosečníků lze vybrat a poslat kliknutím na dosažitelné místo', async ({ page }) => {
  await openMap(page);
  await page.locator('#people-tab').click();
  await expect(page.locator('.person-row')).toHaveCount(5);
  await page.locator('[data-person=settler-0]').first().click();
  await expect(page.locator('#person-detail h3')).toHaveText('Jáchym');
  await page.waitForTimeout(100);
  const target = await page.evaluate(async () => {
    const scene = (window as any).prduch;
    const { findPath } = await import('/src/settlers.ts' as string);
    const person = scene.people[0];
    const cell = scene.world.tiles.find((tile: any) => {
      const path = findPath(scene.world, scene.blocked, person, tile);
      const c = scene.cameras.main;
      const sx = c.width / 2 + ((tile.x - tile.y) * 40 - c.scrollX - c.width / 2) * c.zoom;
      const sy = c.height / 2 + ((tile.x + tile.y) * 20 - (Math.sqrt(scene.world.tiles.length) - 1) * 20 - c.scrollY - c.height / 2) * c.zoom;
      return path?.length === 2 && !scene.people.some((p: any) => p.x === tile.x && p.y === tile.y) && !scene.pickPerson(sx, sy);
    });
    return { x: cell.x, y: cell.y };
  });
  // Wait for the focused camera matrix before clicking the actual canvas.
  await page.waitForTimeout(100);
  const point = await page.evaluate(({ x, y }) => {
    const scene = (window as any).prduch, c = scene.cameras.main;
    const rect = scene.game.canvas.getBoundingClientRect();
    return { x: rect.x + c.width / 2 + ((x - y) * 40 - c.scrollX - c.width / 2) * c.zoom, y: rect.y + c.height / 2 + ((x + y) * 20 - (Math.sqrt(scene.world.tiles.length) - 1) * 20 - c.scrollY - c.height / 2) * c.zoom };
  }, target);
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#person-state')).toContainText('Na cestě');
  await expect.poll(async () => page.evaluate(() => (window as any).prduch.people[0].path.length), { timeout: 15000 }).toBe(0);
  expect(await page.evaluate(() => ({ x: (window as any).prduch.people[0].x, y: (window as any).prduch.people[0].y }))).toEqual(target);
  // Rejected destinations keep the person on dry land.
  expect(await page.evaluate(() => (window as any).prduch.movePerson(0, 0))).toBe(false);
  await expect(page.locator('#toast')).toContainText('Tudy to nejde');
  await page.locator('#explore-tab').click();
  expect(await page.evaluate(() => (window as any).prduch.selectedPerson)).toBeNull();
});

test('cesty obcházejí překážky a změna rozkazu uprostřed kroku neřeže rohy', async ({ page }) => {
  await openMap(page);
  const issues = await page.evaluate(async () => {
    const { generateWorld } = await import('/src/world.ts' as string);
    const { createSettlers, findPath, walkable, advanceSettler } = await import('/src/settlers.ts' as string);
    const errors: string[] = [];
    for (const seed of [1, 42, 2406, 999999]) {
      const world = generateWorld(seed);
      const blocked = new Set<string>(world.objects.filter((o: any) => o.category !== 'animals' && o.category !== 'predators').map((o: any) => `${o.x},${o.y}`));
      const people = createSettlers(world, blocked);
      if (people.length !== 5 || new Set(people.map((p: any) => `${p.x},${p.y}`)).size !== 5) errors.push('spawn');
      for (const person of people) {
        const goal = world.tiles.find((t: any) => (findPath(world, blocked, person, t)?.length ?? 0) > 12);
        const route = findPath(world, blocked, person, goal)!;
        let previous = person;
        for (const cell of route) {
          if (!walkable(world, blocked, cell) || Math.abs(previous.x - cell.x) + Math.abs(previous.y - cell.y) !== 1) errors.push('nebezpečný krok');
          previous = cell;
        }
        person.path = route;
        for (let i = 0; person.path.length && i < 10000; i++) advanceSettler(person, .05);
        if (person.x !== goal.x || person.y !== goal.y) errors.push('nedošel do cíle');
      }
    }
    const scene = (window as any).prduch;
    scene.selectPerson('settler-0');
    const person = scene.people[0];
    const goal = scene.world.tiles.find((t: any) => (findPath(scene.world, scene.blocked, person, t)?.length ?? 0) > 4);
    scene.movePerson(goal.x, goal.y);
    advanceSettler(person, .1);
    const next = person.path[0];
    const position = { x: person.x, y: person.y };
    scene.movePerson(goal.x, goal.y);
    if (person.path[0].x !== next.x || person.path[0].y !== next.y || person.x !== position.x || person.y !== position.y) errors.push('změna cesty přes roh');
    scene.stopPerson();
    if (person.path.length !== 1) errors.push('zastavení uprostřed kroku');
    return errors;
  });
  expect(issues).toEqual([]);
});
