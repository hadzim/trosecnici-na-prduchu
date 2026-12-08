import { test, expect } from '@playwright/test';
const openModel = async (page: any) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
};
for (const sex of ['male', 'female'])
  test(`${sex} donkey trains for three days and becomes one healthy carrier`, async ({ page }) => {
    await openModel(page);
    const r = await page.evaluate(async (sex) => {
      const { isProtected } = await import('/src/wildlife.ts' as string);
      const { Settlement, DONKEY_TRAINING_TIME } = await import('/src/settlement.ts' as string),
        { JUVENILE } = await import('/src/game-time.ts' as string),
        { walkable } = await import('/src/settlers.ts' as string);
      const tiles = Array.from({ length: 432 }, (_, i) => ({
          x: i % 24,
          y: Math.floor(i / 24),
          terrain: 'grass',
          variant: 0,
        })),
        world = {
          seed: 1,
          tiles,
          objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
          tileAt: (x: number, y: number) =>
            x >= 0 && y >= 0 && x < 24 && y < 18 ? tiles[y * 24 + x] : undefined,
        },
        people: any[] = [],
        blocked = new Set(['0,0']),
        sim = new Settlement(world, people, blocked, []),
        b = sim.place('stable', 2, 2);
      b.animals = [
        {
          id: 'donor',
          kind: 'donkey',
          sex,
          age: JUVENILE,
          health: 75,
          hunger: 0,
          thirst: 0,
          pregnancy: null,
        },
      ];
      const unfinished = sim.trainDonkey(b.id);
      b.progress = 1;
      const started = sim.trainDonkey(b.id),
        duplicate = sim.trainDonkey(b.id);
      sim.update(DONKEY_TRAINING_TIME - 0.1);
      const early = people.length;
      sim.update(0.2);
      const p = people[0],
        health = p.health;
      for (const action of ['chop', 'mine', 'build', 'catch', 'auto', 'hunt', 'move'])
        sim.setAction(p, action);
      const otherActions = p.action,
        resource = sim.assign(p, 'resource', 'tree', { x: 8, y: 8 }),
        shelter = sim.enter(p, {
          id: 'home',
          kind: 'house',
          x: 10,
          y: 10,
          progress: 1,
          materials: {},
        }),
        equipment = sim.takeEquipment(p, 'armor');
      for (let i = 0; i < 600; i++) sim.update(1);
      const human = { ...p, kind: undefined, id: 'human', health: 100 },
        other = { ...human, id: 'other' };
      const group = {
        alone: isProtected(p, [p]),
        notGuard: isProtected(human, [human, p]),
        protectedHuman: isProtected(human, [human, other]),
        protectedCarrier: isProtected(p, [p, human, other]),
      };
      return {
        group,
        unfinished,
        started,
        duplicate,
        early,
        count: people.length,
        kind: p.kind,
        appearance: p.appearance,
        animals: b.animals.length,
        job: b.donkeyTraining ?? null,
        walkable: walkable(world, blocked, { x: Math.round(p.x), y: Math.round(p.y) }, p.size),
        action: p.action,
        otherActions,
        resource,
        shelter,
        equipment,
        healthy: p.health === health,
        noNeeds: !('hunger' in p) && !('thirst' in p),
      };
    }, sex);
    expect(r).toEqual({
      group: { alone: false, notGuard: false, protectedHuman: true, protectedCarrier: true },
      unfinished: false,
      started: true,
      duplicate: false,
      early: 0,
      count: 1,
      kind: 'donkey-carrier',
      appearance: 'donkey',
      animals: 0,
      job: null,
      walkable: true,
      action: 'carry',
      otherActions: 'carry',
      resource: false,
      shelter: false,
      equipment: false,
      healthy: true,
      noNeeds: true,
    });
  });
test('carrier transports mixed cargo and tools, feeds sites, and drops cargo when killed', async ({
  page,
}) => {
  await openModel(page);
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler, inventoryCount } = await import('/src/settlers.ts' as string),
      { JUVENILE } = await import('/src/game-time.ts' as string),
      { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const tiles = Array.from({ length: 432 }, (_, i) => ({
        x: i % 24,
        y: Math.floor(i / 24),
        terrain: 'grass',
        variant: 0,
      })),
      world = {
        seed: 1,
        tiles,
        objects: [
          { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 },
        ] as any[],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 24 && y < 18 ? tiles[y * 24 + x] : undefined,
      },
      people: any[] = [],
      blocked = new Set(['0,0']),
      drops: any[] = [],
      sim = new Settlement(world, people, blocked, drops),
      b = sim.place('stable', 2, 2);
    b.progress = 1;
    b.animals = [{ id: 'donor', kind: 'donkey', sex: 'male', age: JUVENILE, health: 75 }];
    sim.trainDonkey(b.id);
    sim.update(45.1);
    const p = people[0];
    sim.storages[0].items = {};
    drops.push({
      x: 4,
      y: 6,
      ownerId: 'mixed',
      items: [
        { kind: 'wood', quantity: 1 },
        { kind: 'stone', quantity: 1 },
      ],
    });
    sim.targetDrop(p, 0);
    let mixed = false,
      max = 0;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        sim.update(0.1);
        max = Math.max(max, inventoryCount(p));
        mixed ||=
          p.inventory.some((a: any) => a.kind === 'wood') &&
          p.inventory.some((a: any) => a.kind === 'stone');
        advanceSettler(p, 0.1);
      }
    };
    run(80);
    const delivered = { wood: sim.stock.wood, stone: sim.stock.stone };
    drops.push({
      x: 4,
      y: 6,
      ownerId: 'tools',
      items: [
        { kind: 'axe', quantity: 1 },
        { kind: 'pickaxe', quantity: 1 },
      ],
    });
    sim.targetDrop(p, drops.length - 1);
    run(80);
    const tools = { axe: sim.stock.axe, pickaxe: sim.stock.pickaxe };
    const site = sim.place('house', 10, 8);
    drops.push({
      x: 5,
      y: 7,
      ownerId: 'materials',
      items: [
        { kind: 'wood', quantity: 2 },
        { kind: 'stone', quantity: 1 },
      ],
    });
    run(100);
    const supplied = { ...site.materials },
      unbuilt = site.progress;
    p.inventory = [
      { kind: 'gold', quantity: 1 },
      { kind: 'wood', quantity: 1 },
    ];
    p.x = 15;
    p.y = 12;
    p.path = [];
    world.objects.push({
      id: 'wolf',
      kind: 'wolf',
      category: 'predators',
      x: 16,
      y: 12,
      variant: 0,
    });
    const wildlife = new WildlifeSimulation(world, people, blocked, undefined, {
      immigration: false,
    });
    wildlife.agents[0].hunger = 0;
    let hit = false,
      died = false;
    for (let i = 0; i < 150; i++) {
      const events = wildlife.update(0.1);
      hit ||= events.some((e: any) => e.type === 'hit');
      died ||= events.some((e: any) => e.type === 'died');
    }
    sim.update(0.1);
    const cargo = drops.filter((d) => d.ownerId === p.id).flatMap((d) => d.items);
    return {
      mixed,
      max,
      delivered,
      tools,
      supplied,
      unbuilt,
      hit,
      died,
      removed: !people.includes(p),
      cargo,
    };
  });
  expect(r.mixed).toBe(true);
  expect(r.max).toBe(2);
  expect(r.delivered).toEqual({ wood: 1, stone: 1 });
  expect(r.tools).toEqual({ axe: 1, pickaxe: 1 });
  expect(r.supplied).toEqual({ wood: 2, stone: 1 });
  expect(r.unbuilt).toBe(0);
  expect(r.hit && r.died && r.removed).toBe(true);
  expect(r.cargo).toEqual([
    { kind: 'gold', quantity: 1 },
    { kind: 'wood', quantity: 1 },
  ]);
});
test('demolition cancels training and a blocked exit delays the completed carrier', async ({
  page,
}) => {
  await openModel(page);
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { JUVENILE } = await import('/src/game-time.ts' as string);
    const fixture = () => {
      const tiles = Array.from({ length: 432 }, (_, i) => ({
          x: i % 24,
          y: Math.floor(i / 24),
          terrain: 'grass',
          variant: 0,
        })),
        world = {
          seed: 1,
          tiles,
          objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
          tileAt: (x: number, y: number) =>
            x >= 0 && y >= 0 && x < 24 && y < 18 ? tiles[y * 24 + x] : undefined,
        },
        people: any[] = [],
        blocked = new Set(['0,0']),
        sim = new Settlement(world, people, blocked, []),
        b = sim.place('stable', 2, 2);
      b.progress = 1;
      b.animals = [{ id: 'donor', kind: 'donkey', sex: 'female', age: JUVENILE, health: 75 }];
      return { world, people, blocked, sim, b };
    };
    const a = fixture();
    a.sim.trainDonkey(a.b.id);
    a.sim.update(15);
    a.sim.demolish(a.b.id);
    a.sim.update(100);
    const b = fixture();
    b.sim.trainDonkey(b.b.id);
    for (const t of b.world.tiles) b.blocked.add(`${t.x},${t.y}`);
    b.sim.update(46);
    const waiting = {
      people: b.people.length,
      animals: b.b.animals.length,
      remaining: b.b.donkeyTraining.remaining,
    };
    b.blocked.delete('3,4');
    b.sim.update(0.1);
    b.sim.update(100);
    return {
      cancelled: a.people.length === 0,
      released: a.sim.released.map((a: any) => a.kind),
      waiting,
      count: b.people.length,
      spot: { x: b.people[0].spawn.x, y: b.people[0].spawn.y },
    };
  });
  expect(r).toEqual({
    cancelled: true,
    released: ['donkey'],
    waiting: { people: 0, animals: 1, remaining: 0 },
    count: 1,
    spot: { x: 3, y: 4 },
  });
});
test('stable training button creates a selectable animated carrier with saddlebags and only hauling', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 20000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    const t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'stable')),
      b = s.settlement.place('stable', t.x, t.y);
    b.progress = 1;
    b.animals = [{ id: 'ui-donor', kind: 'donkey', sex: 'female', age: 360, health: 75 }];
    s.drawSettlement();
    s.inspectBuilding(b);
  });
  await page.locator('#train-donkey').click();
  await expect(page.locator('#train-donkey')).toBeDisabled();
  await expect(page.locator('#donkey-training-time')).toContainText('3 dny');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.update(15);
    s.hooks.settlement(s.settlement);
  });
  await expect(page.locator('#donkey-training-time')).toContainText('2 dny');
  const r = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.settlement.update(30.1);
    s.update(1000, 0);
    const p = s.people.find((p: any) => p.kind === 'donkey-carrier'),
      image = s.peopleSprites.get(p.id);
    s.selectPerson(p.id);
    return {
      id: p.id,
      key: image.texture.key,
      frames: s.textures.get(image.texture.key).getFrameNames().length,
      donor: s.settlement.buildings[0].animals.length,
    };
  });
  expect(r.key).toBe('animal-donkey-carrier');
  expect(r.frames).toBe(90);
  expect(r.donor).toBe(0);
  await expect(page.locator('#person-detail h3')).toHaveText('Oslík nosič');
  await expect(page.locator('[data-action]')).toHaveCount(1);
  await expect(page.locator('[data-action=carry]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#person-health')).toHaveText('Zdraví 75 / 75');
  await expect(page.locator('[data-take-gear]')).toHaveCount(0);
  const point = await page.evaluate((id) => {
    const s = (window as any).prduch,
      p = s.people.find((p: any) => p.id === id),
      image = s.peopleSprites.get(id),
      c = s.cameras.main;
    s.cameras.main.setZoom(1).centerOn(image.x, image.y - 40);
    return { id };
  }, r.id);
  await page.locator('#clear-selection').click();
  await page.waitForTimeout(100);
  const click = await page.evaluate((id) => {
    const s = (window as any).prduch,
      image = s.peopleSprites.get(id),
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    for (let dy = 10; dy < 110; dy += 2)
      for (let dx = -50; dx < 50; dx += 2) {
        const x = c.width / 2 + (image.x + dx - c.scrollX - c.width / 2) * c.zoom,
          y = c.height / 2 + (image.y - dy - c.scrollY - c.height / 2) * c.zoom;
        if (s.pickPerson(x, y)?.id === id) return { x: r.x + x, y: r.y + y };
      }
    throw Error('No carrier hit pixel');
  }, point.id);
  await page.mouse.click(click.x, click.y);
  await expect(page.locator('#person-detail h3')).toHaveText('Oslík nosič');
  const cargo = await page.evaluate((id) => {
    const s = (window as any).prduch,
      p = s.people.find((p: any) => p.id === id);
    p.inventory = [
      { kind: 'wood', quantity: 1 },
      { kind: 'stone', quantity: 1 },
    ];
    s.update(1100, 0);
    s.selectPerson(id);
    return s.heldItems.get(id).filter((i: any) => i.visible).length;
  }, r.id);
  expect(cargo).toBe(2);
  await expect(page.locator('#person-cargo')).toContainText('Brašny 2/2');
  await page.locator('#inventory-button').click();
  await expect(page.locator('[data-item=wood] strong')).toHaveText('1');
  await expect(page.locator('[data-item=stone] strong')).toHaveText('1');
  await page.evaluate((id) => {
    const s = (window as any).prduch,
      p = s.people.find((p: any) => p.id === id);
    p.health = 0;
    s.update(1200, 0);
  }, r.id);
  expect(await page.evaluate((id) => !(window as any).prduch.peopleSprites.has(id), r.id)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
