import { expect, test } from '@playwright/test';
import { selectOnMap } from './map-input';

test('postavu za věží lze vybrat kliknutím na mapu', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(false);
    const tile = s.world.tiles.find(
      (t: any) =>
        s.settlement.canPlace(t.x, t.y) &&
        !s.world.objects.some((o: any) => Math.hypot(o.x - t.x, o.y - t.y) < 2) &&
        ['grass', 'sand'].includes(s.world.tileAt(t.x - 1, t.y)?.terrain),
    );
    s.placeBuilding('tower', tile.x, tile.y);
    s.settlement.buildings[0].progress = 1;
    const person = s.people[0];
    person.x = tile.x - 1;
    person.y = tile.y;
    person.path = [];
    s.peopleSprites
      .get(person.id)
      .setPosition((person.x - person.y) * 40, (person.x + person.y) * 20 - 1660 + 21)
      .setDepth((person.x + person.y) * 20 - 1660);
  });
  await page.locator('#clear-selection').click();
  await selectOnMap(page);
  await expect(page.locator('#person-detail h3')).toHaveText('Jáchym');
  await expect(page.locator('#building-detail')).toHaveCount(0);
});

test('strážní věž stojí dvě dřeva a dva kameny a staví se dělníkem', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const result = await page.evaluate(async () => {
    const s = (window as any).prduch;
    const { advanceSettler, findPath } = await import('/src/settlers.ts' as string);
    s.setMotion(true);
    s.selectPerson(s.people[0].id);
    s.setAction('build');
    const tile = s.world.tiles.find((t: any) => {
      const path = findPath(s.world, s.blocked, s.people[0], t);
      return s.settlement.canPlace(t.x, t.y) && path && path.length > 2 && path.length < 9;
    });
    s.placeBuilding('tower', tile.x, tile.y);
    const b = s.settlement.buildings[0];
    for (let i = 0; i < 100; i++) {
      s.settlement.update(0.1);
      advanceSettler(s.people[0], 0.1);
    }
    const unfunded = b.progress;
    s.settlement.storages[0].items.wood = 2;
    s.settlement.storages[0].items.stone = 2;
    // Include physical tool pickup and four material trips before the three-day build.
    for (let i = 0; i < 2400 && b.progress < 1; i++) {
      s.settlement.update(0.1);
      advanceSettler(s.people[0], 0.1);
    }
    return {
      unfunded,
      kind: b.kind,
      progress: b.progress,
      materials: b.materials,
      stock: s.settlement.stock,
      capacity: s.settlement.storages.reduce((n: number, t: any) => n + t.capacity, 0),
    };
  });
  expect(result.unfunded).toBe(0);
  expect(result.kind).toBe('tower');
  expect(result.progress).toBe(1);
  expect(result.materials).toEqual({ wood: 2, stone: 2 });
  expect(result.stock.wood).toBe(0);
  expect(result.stock.stone).toBe(0);
  expect(result.capacity).toBe(10);
  await expect(page.locator('#building-detail h2')).toHaveText('Strážní věž');
  await expect(page.locator('#building-detail')).not.toContainText('Schovaní obyvatelé');
  await page.locator('#clear-selection').click();
  await page.evaluate(() => {
    const s = (window as any).prduch,
      b = s.settlement.buildings[0];
    s.cameras.main.setZoom(1).centerOn((b.x - b.y) * 40, (b.x + b.y) * 20 - 1660 - 100);
  });
  await page.waitForTimeout(100);
  const flag = await page.evaluate(() => {
    const s = (window as any).prduch,
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    return { x: r.x + c.width / 2 + 50, y: r.y + c.height / 2 - 120 };
  });
  await page.mouse.click(flag.x, flag.y);
  await expect(page.locator('#building-detail h2')).toHaveText('Strážní věž');
});
