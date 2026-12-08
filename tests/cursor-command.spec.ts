import { test, expect } from '@playwright/test';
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
