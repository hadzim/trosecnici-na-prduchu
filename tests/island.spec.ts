import { selectOnMap } from './map-input';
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
  // Inspect a real map target at a usable zoom, including after the full-island overview.
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const wreck = scene.world.objects.find((object: any) => object.kind === 'wreck');
    const sprite = scene.sprites.get(wreck.id);
    scene.cameras.main.setZoom(1).centerOn(sprite.x, sprite.y - 50);
  });
  await page.waitForTimeout(100);
  const point = await page.evaluate(() => {
    const scene = (window as any).prduch;
    const object = scene.world.objects.find((object: any) => object.kind === 'wreck');
    const sprite = scene.sprites.get(object.id);
    const camera = scene.cameras.main;
    const rect = scene.game.canvas.getBoundingClientRect();
    for (let dy = 35; dy < 135; dy += 3)
      for (let dx = -45; dx <= 45; dx += 3) {
        const x =
            camera.width / 2 + (sprite.x + dx - camera.scrollX - camera.width / 2) * camera.zoom,
          y =
            camera.height / 2 + (sprite.y - dy - camera.scrollY - camera.height / 2) * camera.zoom;
        if (scene.pickObject(x, y)?.id === object.id && !scene.pickPerson(x, y))
          return { x: rect.x + x, y: rect.y + y };
      }
    throw Error('No exposed wreck pixel');
  });
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#storage-detail h2')).toContainText('Vrak');
  await expect(page.locator('.capacity')).toContainText('/ 10');
}

test('mapa se načte bez chyb a funguje i bez externích služeb', async ({ page }) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    if (!route.request().url().startsWith('http://localhost:5173')) {
      external.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  await openMap(page);
  await expect(page.locator('#seed-label')).toHaveText('#2406');
  await expect(page.locator('.layer')).toHaveCount(0);
  await expect(page.locator('#context-content')).toBeVisible();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('kliknutí na mapě přepíná panel mezi vrakem a postavou', async ({ page }) => {
  await openMap(page);
  await clickWreck(page);
  await expect(page.locator('#storage-detail')).toBeVisible();
  await selectOnMap(page);
  await expect(page.locator('#person-detail')).toBeVisible();
  await expect(page.locator('#storage-detail')).toHaveCount(0);
});

test('tažení, kolečko, klávesnice a přehledová mapka ovládají kameru', async ({ page }) => {
  await openMap(page);
  const initial = await camera(page);
  const box = (await page.locator('#game').boundingBox())!;
  await page.mouse.move(box.x + 350, box.y + 350);
  // Left dragging must neither pan nor turn its release into a selection.
  await page.mouse.down();
  await page.mouse.move(box.x + 450, box.y + 400, { steps: 8 });
  await page.mouse.up();
  expect(await camera(page)).toEqual(initial);
  await expect(page.locator('.empty-inspector')).toBeVisible();
  await page.mouse.move(box.x + 350, box.y + 350);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(box.x + 450, box.y + 400, { steps: 8 });
  await page.mouse.up({ button: 'right' });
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
  const original = await page.evaluate(() =>
    (window as any).prduch.world.objects.map((object: any) => object.id),
  );
  await page.locator('#map-info-button').click();
  await page.locator('#new-island').click();
  await expect(page.locator('#seed-label')).not.toHaveText('#2406');
  const newLabel = await page.locator('#seed-label').textContent();
  await page.reload();
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#seed-label')).toHaveText(newLabel!);
  await page.goBack();
  await expect(page.locator('#seed-label')).toHaveText('#2406');
  expect(
    await page.evaluate(() => (window as any).prduch.world.objects.map((object: any) => object.id)),
  ).toEqual(original);
});

test('pauza zastaví postavy, zvířata, herní čas i výrobu a pak hra naváže', async ({ page }) => {
  await openMap(page);
  await page.locator('#toggle-motion').click();
  await expect(page.locator('#toggle-motion')).toHaveAccessibleName('Pokračovat ve hře');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const person = scene.people[0];
    scene.settlement.setAction(person, 'move');
    person.path = [{ x: Math.round(person.x) + 2, y: Math.round(person.y) }];
    const tile = scene.world.tiles.find((tile: any) =>
      scene.settlement.canPlace(tile.x, tile.y, 'toolshop'),
    );
    const shop = scene.settlement.place('toolshop', tile.x, tile.y);
    shop.progress = 1;
    scene.settlement.updateProduction(0);
    const store = scene.settlement.storages.find((storage: any) => storage.id === shop.id);
    store.items = { wood: 2 };
    scene.settlement.queueProduction(shop.id, 'rope');
  });
  const readState = () =>
    page.evaluate(() => {
      const scene = (window as any).prduch;
      const { x, y, path } = scene.people[0];
      return {
        person: { x, y, path },
        objects: JSON.stringify(scene.world.objects),
        clock: scene.calendar.elapsed,
        time: scene.simulationTime,
        production: scene.settlement.buildings.find((b: any) => b.kind === 'toolshop').production[0]
          .remaining,
      };
    });
  const state = await readState();
  await page.waitForTimeout(350);
  expect(await readState()).toEqual(state);
  await page.locator('#zoom-in').click();
  expect(await readState()).toEqual(state);
  await page.locator('#toggle-motion').click();
  await expect.poll(async () => (await readState()).time).toBeGreaterThan(state.time);
  const running = await readState();
  expect(running.person).not.toEqual(state.person);
  expect(running.clock).toBeGreaterThan(state.clock);
  expect(running.production).toBeLessThan(state.production);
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
      for (const kind of [
        'pine',
        'oak',
        'berries',
        'stone',
        'iron',
        'coal',
        'gold',
        'sheep',
        'boar',
        'deer',
        'hare',
        'wreck',
        'wolf',
        'bear',
        'tiger',
        'jaguar',
      ]) {
        if (!world.objects.some((object: any) => object.kind === kind))
          problems.push(`${seed}: chybí ${kind}`);
      }
      for (const object of world.objects) {
        const terrain = world.tileAt(object.x, object.y)?.terrain;
        if (object.kind === 'wreck' ? terrain !== 'sand' : terrain !== 'grass')
          problems.push(`${seed}: objekt ve vodě`);
      }
      if (
        new Set(world.objects.map((object: any) => `${object.x},${object.y}`)).size !==
        world.objects.length
      )
        problems.push(`${seed}: překryté objekty`);
      if (JSON.stringify(world.tiles) !== JSON.stringify(generateWorld(seed).tiles))
        problems.push(`${seed}: nestálý terén`);
    }
    return problems;
  });
  expect(result).toEqual([]);
});

test('mobilní deník, dotykový posun a přiblížení dvěma prsty', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await openMap(page);
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  await page.locator('#menu-toggle').tap();
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  await expect(page.locator('#context-content')).toBeVisible();
  await page.locator('#sidebar-scrim').tap({ position: { x: 340, y: 300 } });
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  await expect(page.locator('#sidebar')).not.toBeInViewport();
  const cdp = await context.newCDPSession(page);
  const initial = await camera(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 120, y: 400 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 160, y: 440 }],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(await camera(page)).toEqual(initial);
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  // Translating two contacts pans, while their unchanged distance preserves zoom.
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 110, y: 450, id: 1 },
      { x: 210, y: 450, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 170, y: 480, id: 1 },
      { x: 210, y: 450, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 170, y: 480, id: 1 },
      { x: 270, y: 480, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const panned = await camera(page);
  expect(panned.x).toBeLessThan(initial.x);
  expect(panned.y).toBeLessThan(initial.y);
  expect(panned.zoom).toBeCloseTo(initial.zoom, 4);
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 130, y: 450, id: 1 },
      { x: 230, y: 450, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 90, y: 450, id: 1 },
      { x: 270, y: 450, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await camera(page)).zoom).toBeGreaterThan(initial.zoom * 1.4);
  await page.locator('#fit-map').tap();
  await clickWreck(page);
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await context.close();
});

test('trosečníka lze vybrat a poslat kliknutím na dosažitelné místo', async ({ page }) => {
  await openMap(page);
  await selectOnMap(page);
  await expect(page.locator('#person-detail h3')).toHaveText('Jáchym');
  await page.waitForTimeout(100);
  const target = await page.evaluate(async () => {
    const scene = (window as any).prduch;
    scene.setMotion(true);
    const { findPath } = await import('/src/settlers.ts' as string);
    const person = scene.people[0];
    const cell = scene.world.tiles.find((tile: any) => {
      const path = findPath(scene.world, scene.blocked, person, tile);
      const c = scene.cameras.main;
      const sx = c.width / 2 + ((tile.x - tile.y) * 40 - c.scrollX - c.width / 2) * c.zoom;
      const sy =
        c.height / 2 +
        ((tile.x + tile.y) * 20 -
          (Math.sqrt(scene.world.tiles.length) - 1) * 20 -
          c.scrollY -
          c.height / 2) *
          c.zoom;
      return (
        path !== null &&
        path.length >= 1 &&
        path.length <= 6 &&
        !scene.people.some((p: any) => p.x === tile.x && p.y === tile.y) &&
        !scene.wildlife.agents.some(
          (a: any) => Math.round(a.object.x) === tile.x && Math.round(a.object.y) === tile.y,
        ) &&
        !scene.pickPerson(sx, sy) &&
        !scene.pickObject(sx, sy)
      );
    });
    return { x: cell.x, y: cell.y };
  });
  // Wait for the focused camera matrix before clicking the actual canvas.
  await page.waitForTimeout(100);
  const point = await page.evaluate(({ x, y }) => {
    const scene = (window as any).prduch,
      c = scene.cameras.main;
    const rect = scene.game.canvas.getBoundingClientRect();
    return {
      x: rect.x + c.width / 2 + ((x - y) * 40 - c.scrollX - c.width / 2) * c.zoom,
      y:
        rect.y +
        c.height / 2 +
        ((x + y) * 20 - (Math.sqrt(scene.world.tiles.length) - 1) * 20 - c.scrollY - c.height / 2) *
          c.zoom,
    };
  }, target);
  await page.mouse.click(point.x, point.y, { button: 'right' });
  await expect
    .poll(async () => page.evaluate(() => (window as any).prduch.people[0].path.length), {
      timeout: 45000,
    })
    .toBe(0);
  expect(
    await page.evaluate(() => ({
      x: (window as any).prduch.people[0].x,
      y: (window as any).prduch.people[0].y,
    })),
  ).toEqual(target);
  // Rejected destinations keep the person on dry land.
  expect(await page.evaluate(() => (window as any).prduch.movePerson(0, 0))).toBe(false);
  await expect(page.locator('#toast')).toContainText('Tudy to nejde');
  await page.locator('#clear-selection').click();
  expect(await page.evaluate(() => (window as any).prduch.selectedPerson)).toBeNull();
});

test('cesty obcházejí překážky a změna rozkazu uprostřed kroku neřeže rohy', async ({ page }) => {
  await openMap(page);
  const issues = await page.evaluate(async () => {
    const { generateWorld } = await import('/src/world.ts' as string);
    const { createSettlers, findPath, walkable, advanceSettler } = await import(
      '/src/settlers.ts' as string
    );
    const errors: string[] = [];
    for (const seed of [1, 42, 2406, 999999]) {
      const world = generateWorld(seed);
      const blocked = new Set<string>(
        world.objects
          .filter((o: any) => o.category !== 'animals' && o.category !== 'predators')
          .map((o: any) => `${o.x},${o.y}`),
      );
      const people = createSettlers(world, blocked);
      if (people.length !== 10 || new Set(people.map((p: any) => `${p.x},${p.y}`)).size !== 10)
        errors.push('spawn');
      for (const person of people) {
        const goal = world.tiles.find(
          (t: any) => (findPath(world, blocked, person, t)?.length ?? 0) > 12,
        );
        const route = findPath(world, blocked, person, goal)!;
        let previous = person;
        for (const cell of route) {
          if (
            !walkable(world, blocked, cell) ||
            Math.abs(previous.x - cell.x) + Math.abs(previous.y - cell.y) !== 1
          )
            errors.push('nebezpečný krok');
          previous = cell;
        }
        person.path = route;
        for (let i = 0; person.path.length && i < 10000; i++) advanceSettler(person, 0.05);
        if (person.x !== goal.x || person.y !== goal.y) errors.push('nedošel do cíle');
      }
    }
    const scene = (window as any).prduch;
    scene.selectPerson('settler-0');
    const person = scene.people[0];
    const goal = scene.world.tiles.find(
      (t: any) => (findPath(scene.world, scene.blocked, person, t)?.length ?? 0) > 4,
    );
    scene.movePerson(goal.x, goal.y);
    advanceSettler(person, 0.1);
    const next = person.path[0];
    const position = { x: person.x, y: person.y };
    scene.movePerson(goal.x, goal.y);
    if (
      person.path[0].x !== next.x ||
      person.path[0].y !== next.y ||
      person.x !== position.x ||
      person.y !== position.y
    )
      errors.push('změna cesty přes roh');
    scene.stopPerson();
    if (person.path.length !== 1) errors.push('zastavení uprostřed kroku');
    return errors;
  });
  expect(issues).toEqual([]);
});
