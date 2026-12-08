import { selectOnMap } from './map-input';
import { expect, test } from '@playwright/test';

test('vrak, nástroje, kapacity a stavební náklady umožňují rozběhnout osadu', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const errors = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string);
    const { advanceSettler } = await import('/src/settlers.ts' as string);
    const people = structuredClone((window as any).prduch.people.slice(0, 2));
    people.forEach((p: any, i: number) => {
      p.x = 2;
      p.y = 2 + i;
      p.path = [];
      p.inventory = [];
    });
    const objects = [
      { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 2, y: 1, variant: 0 },
      { id: 'tree', kind: 'pine', category: 'trees', x: 5, y: 2, variant: 0 },
      { id: 'rock', kind: 'stone', category: 'rocks', x: 5, y: 4, variant: 0 },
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
    const blocked = new Set<string>(objects.map((o) => `${o.x},${o.y}`));
    const drops: any[] = [];
    const sim = new Settlement(world, people, blocked, drops);
    const errors: string[] = [];
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        sim.update(0.1);
        people.forEach((p: any) => advanceSettler(p, 0.1));
        if (
          sim.storages.some(
            (s: any) =>
              (Object.values(s.items) as number[]).reduce((a, b) => a + b, 0) > s.capacity,
          )
        )
          errors.push('přeplněný sklad');
      }
    };
    if (
      sim.storages[0].capacity !== 10 ||
      sim.stock.axe !== 2 ||
      sim.stock.pickaxe !== 2 ||
      sim.stock.hammer !== 2 ||
      sim.stock.rope !== 2
    )
      errors.push('počáteční vrak');
    const warehouse = sim.place('warehouse', 3, 6);
    sim.setAction(people[0], 'build');
    run(10);
    if (warehouse.progress !== 0) errors.push('stavba bez materiálu');
    sim.setAction(people[0], 'auto');
    run(240);
    if (
      warehouse.progress !== 1 ||
      sim.storages.filter((s: any) => s.capacity === 100).length !== 1
    )
      errors.push('automatika nezvládla první sklad');
    if (warehouse.materials.wood !== 3 || warehouse.materials.stone !== 2)
      errors.push('cena skladu');
    const total = (kind: string) =>
      (sim.stock[kind] ?? 0) +
      drops
        .flatMap((d) => d.items)
        .filter((i) => i.kind === kind)
        .reduce((n, i) => n + i.quantity, 0) +
      people.reduce(
        (n: number, p: any) =>
          n +
          p.inventory
            .filter((i: any) => i.kind === kind)
            .reduce((a: number, b: any) => a + b.quantity, 0),
        0,
      );
    if (
      total('axe') !== 2 ||
      total('pickaxe') !== 2 ||
      total('hammer') !== 2 ||
      total('rope') !== 2
    )
      errors.push('duplikace nástroje');
    const house = sim.place('house', 10, 8);
    sim.setAction(people[0], 'build');
    run(150);
    if (house.progress !== 1 || house.materials.wood !== 2 || house.materials.stone !== 1)
      errors.push('cena domu');
    return errors;
  });
  expect(errors).toEqual([]);
  await selectOnMap(page);
  await expect(page.locator('.row-action')).toHaveCount(0);
  await page.locator('[data-action=chop]').click();
  expect(await page.evaluate(() => (window as any).prduch.people[0].action)).toBe('chop');
  const side = (await page.locator('#sidebar').boundingBox())!,
    card = (await page.locator('#person-detail').boundingBox())!;
  expect(card.x).toBeGreaterThanOrEqual(side.x);
  expect(card.x + card.width).toBeLessThanOrEqual(side.x + side.width);
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.locator('#clear-selection').click();
  await expect(page.locator('#person-detail')).toHaveCount(0);
});
