import { test, expect } from '@playwright/test';
test('inventory counts each physical location and excludes consumed building materials', async ({
  page,
}) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const r = await page.evaluate(async () => {
    const { inventoryTotals } = await import('/src/inventory.ts' as string);
    const people = [
      {
        inventory: [
          { kind: 'axe', quantity: 1 },
          { kind: 'wood', quantity: 2 },
        ],
        equipment: [{ kind: 'armor', quantity: 1 }],
      },
      {
        inventory: [
          { kind: 'rope', quantity: 1 },
          { kind: 'sword', quantity: 1 },
        ],
        equipment: [{ kind: 'armor', quantity: 1 }],
      },
    ];
    const stores = [{ items: { wood: 3, axe: 2, armor: 1 } }, { items: { coal: 4, steel: 2 } }],
      ground = [
        {
          items: [
            { kind: 'wood', quantity: 4 },
            { kind: 'armor', quantity: 1 },
            { kind: 'axe', quantity: 0 },
          ],
        },
      ],
      buildings = [
        { progress: 0.5, materials: { wood: 2 } },
        { progress: 1, materials: { wood: 999, stone: 999 } },
      ];
    const before = inventoryTotals(people, stores, ground, buildings);
    people[0].inventory[1].quantity = 0;
    ground[0].items[0].quantity += 2;
    people[0].equipment[0].quantity = 0;
    people[0].inventory.push({ kind: 'armor', quantity: 1 });
    const after = inventoryTotals(people, stores, ground, buildings);
    return { before, after };
  });
  expect(r.before.wood).toEqual({ hands: 2, equipped: 0, storage: 3, ground: 6, total: 11 });
  expect(r.before.axe.total).toBe(3);
  expect(r.before.armor).toEqual({ hands: 0, equipped: 2, storage: 1, ground: 1, total: 4 });
  expect(r.before.steel.total).toBe(2);
  expect(r.before.coal.total).toBe(4);
  expect(r.before.stone).toBeUndefined();
  expect(Object.values(r.before).reduce((n: number, i: any) => n + i.total, 0)).toBe(26);
  expect(r.after.wood.total).toBe(11);
  expect(r.after.wood.ground).toBe(8);
  expect(r.after.armor.total).toBe(4);
  expect(r.after.armor.hands).toBe(1);
  expect(r.after.armor.equipped).toBe(1);
});
test('sidebar tools open a live inventory and it fits on mobile without scrolling', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 20000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.settlement.update = () => {};
    s.people.forEach((p: any) => {
      s.settlement.setAction(p, 'move');
      p.inventory = [];
      p.equipment = [];
    });
    s.people[0].inventory = [
      { kind: 'axe', quantity: 1 },
      { kind: 'wood', quantity: 1 },
    ];
    s.people[0].equipment = [{ kind: 'armor', quantity: 1 }];
    s.settlement.storages[0].items = { wood: 3, axe: 2 };
    s.settlement.storages.push({
      id: 'factory-fixture',
      x: 0,
      y: 0,
      capacity: 10,
      items: { steel: 2 },
    });
    s.deathSites.push({
      x: 4,
      y: 4,
      ownerId: 'fixture',
      items: [
        { kind: 'wood', quantity: 4 },
        { kind: 'armor', quantity: 1 },
      ],
    });
    s.settlement.buildings.push(
      { id: 'site-fixture', kind: 'house', x: 5, y: 5, progress: 0.1, materials: { wood: 2 } },
      { id: 'built-fixture', kind: 'house', x: 10, y: 10, progress: 1, materials: { wood: 999 } },
    );
  });
  await expect(page.locator('.topbar #inventory-button')).toHaveCount(0);
  await expect(page.locator('.inspector-tools #build-menu-button + #inventory-button')).toHaveCount(
    1,
  );
  await page.locator('#inventory-button').click();
  await expect(page.locator('#inventory-panel')).toBeVisible();
  await expect(page.locator('.inventory-entry')).toHaveCount(18);
  await expect(page.locator('[data-item=wood] strong')).toHaveText('10');
  await expect(page.locator('[data-item=armor] strong')).toHaveText('2');
  await expect(page.locator('[data-item=axe] strong')).toHaveText('3');
  await expect(page.locator('[data-item=steel] strong')).toHaveText('2');
  await expect(page.locator('[data-item=iron] strong')).toHaveText('0');
  await expect(page.locator('#inventory-total')).toHaveText('17');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.people[0].inventory[1].quantity = 0;
    s.settlement.storages[0].items.wood++;
  });
  await expect(page.locator('[data-item=wood]')).toHaveAttribute(
    'title',
    /V rukou a brašnách: 0.*Ve skladech: 4.*Na zemi: 6/,
  );
  await expect(page.locator('[data-item=wood] strong')).toHaveText('10');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.buildings.find((b: any) => b.id === 'site-fixture').progress = 1;
  });
  await expect(page.locator('[data-item=wood] strong')).toHaveText('8');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 667 });
    if (!(await page.locator('#sidebar').evaluate((el) => el.classList.contains('open'))))
      await page.locator('#menu-toggle').click();
    await page.locator('#inventory-button').click();
    await expect(page.locator('#inventory-panel')).toBeVisible();
    await expect(page.locator('#sidebar')).toHaveClass(/open/);
    const fit = await page.evaluate(() => {
      const h = document.querySelector('.topbar')!,
        side = document.querySelector('#sidebar')!,
        p = document.querySelector('#inventory-panel')!.getBoundingClientRect();
      return {
        header: h.scrollWidth <= innerWidth,
        panel: p.right <= innerWidth,
        sidebar: side.scrollHeight <= side.clientHeight,
      };
    });
    expect(fit).toEqual({ header: true, panel: true, sidebar: true });
  }
  await page.locator('#clear-selection').click();
  await expect(page.locator('#inventory-panel')).toHaveCount(0);
});

test('lišta zásob dovolí změnit společné cíle a otevřít inventář', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.setViewportSize({ width: 390, height: 667 });
  await page.locator('#resource-stock').click();
  const wood = page.locator('[data-reserve-target=wood]');
  const coal = page.locator('[data-reserve-target=coal]');
  await expect(wood).toHaveValue('20');
  await wood.fill('0');
  await wood.press('Tab');
  await coal.fill('12');
  await coal.press('Tab');
  await expect(page.locator('[data-reserve-target=berries]')).toBeInViewport();
  await page.locator('#open-inventory').click();
  await page.locator('#open-reserves').click();
  await expect(wood).toHaveValue('0');
  await expect(coal).toHaveValue('12');
});
