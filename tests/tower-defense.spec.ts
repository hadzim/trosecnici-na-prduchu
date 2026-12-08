import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
  });
});

test('poloměr určuje počet živých lučištníků na dokončené věži', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { towerZones, inTowerZone } = await import('/src/tower-defense.ts' as string),
      s = (window as any).prduch;
    const b = { id: 'tower', kind: 'tower', x: 20, y: 20, progress: 1, materials: {} },
      p = s.people[0],
      q = s.people[1];
    Object.assign(p, { tower: b.id, inventory: [{ kind: 'bow', quantity: 2 }] });
    Object.assign(q, { tower: b.id, inventory: [] });
    const one = towerZones([b], [p, q]);
    q.inventory = [{ kind: 'bow', quantity: 1 }];
    const two = towerZones([b], [p, q]);
    q.health = 0;
    const dead = towerZones([b], [p, q]);
    p.inventory = [];
    const empty = towerZones([b], [p, q]);
    p.inventory = [{ kind: 'bow', quantity: 1 }];
    b.progress = 0.9;
    return {
      one: one[0].radius,
      two: two[0].radius,
      dead: dead[0].radius,
      empty,
      incomplete: towerZones([b], [p, q]),
      edge: inTowerZone({ x: 32, y: 20 }, one),
      outside: inTowerZone({ x: 32.01, y: 20 }, one),
      extended: inTowerZone({ x: 32, y: 20 }, two),
    };
  });
  expect(r).toEqual({
    one: 12,
    two: 12,
    dead: 12,
    empty: [],
    incomplete: [],
    edge: true,
    outside: false,
    extended: true,
  });
});

test('lučištníci musí přijít, rezervují jen jedno místo a při zbourání bezpečně sestoupí', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string),
      { towerZones } = await import('/src/tower-defense.ts' as string);
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
    }));
    const people = (window as any).prduch.people
      .slice(0, 4)
      .map((p: any, i: number) => ({
        ...p,
        x: 1,
        y: 2 + i,
        inventory: [{ kind: 'bow', quantity: 1 }],
        equipment: [],
        path: [],
        action: 'move',
        tower: undefined,
      }));
    people[3].inventory = [];
    const world = {
        objects: [],
        tiles,
        tileAt: (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y),
      },
      sim = new Settlement(world, people, new Set(), []),
      b = sim.place('tower', 6, 6);
    b.progress = 1;
    const noBow = sim.enter(people[3], b),
      a = sim.enter(people[0], b),
      c = sim.enter(people[1], b),
      third = sim.enter(people[2], b),
      before = towerZones([b], people);
    for (let i = 0; i < 200; i++) {
      sim.update(0.1);
      for (const p of people) advanceSettler(p, 0.1);
    }
    const stationed = people.filter((p: any) => p.tower === b.id).length,
      range = towerZones([b], people)[0]?.radius,
      bows = people.slice(0, 2).every((p: any) => p.inventory.some((i: any) => i.kind === 'bow'));
    const exit = { ...people[0].towerExit };
    sim.setAction(people[0], 'move');
    const left = { x: people[0].x, y: people[0].y, tower: people[0].tower ?? null };
    sim.demolish(b.id);
    return {
      noBow,
      a,
      c,
      third,
      before,
      stationed,
      range,
      bows,
      exit,
      left,
      remaining: people.filter((p: any) => p.tower).length,
    };
  });
  expect(r.noBow).toBe(false);
  expect(r.a).toBe(true);
  expect(r.c).toBe(false);
  expect(r.third).toBe(false);
  expect(r.before).toEqual([]);
  expect(r.stationed).toBe(1);
  expect(r.range).toBe(12);
  expect(r.bows).toBe(true);
  expect(r.left).toEqual({ ...r.exit, tower: null });
  expect(r.remaining).toBe(0);
});

test('všechny šelmy respektují ochranu a nově obsazený prostor opustí bez teleportování', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string),
      { towerZones, inTowerZone } = await import('/src/tower-defense.ts' as string);
    const tiles = Array.from({ length: 3600 }, (_, i) => ({
      x: i % 60,
      y: Math.floor(i / 60),
      terrain: 'grass',
      variant: 0,
    }));
    const prey: any = {
      id: 'prey',
      kind: 'hare',
      category: 'animals',
      x: 30,
      y: 25,
      variant: 0,
      age: 9999,
    };
    const objects = [
      prey,
      ...['wolf', 'bear', 'tiger', 'jaguar'].map((kind, i) => ({
        id: kind,
        kind,
        category: 'predators',
        x: 38,
        y: 25 + i,
        variant: 0,
        age: 9999,
      })),
    ];
    const world = {
        seed: 2406,
        tiles,
        objects,
        tileAt: (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y),
      },
      b = { id: 'guard', kind: 'tower', x: 25, y: 25, progress: 1, materials: {} };
    const people = (window as any).prduch.people
      .slice(0, 2)
      .map((p: any, i: number) => ({
        ...p,
        x: i ? 35 : 25,
        y: 25,
        inventory: i ? [] : [{ kind: 'bow', quantity: 1 }],
        tower: i ? undefined : b.id,
        equipment: [],
        path: [],
      }));
    const zones = () => towerZones([b], people),
      sim = new WildlifeSimulation(world, people, new Set(['25,25']), zones);
    const herb = sim.agents.find((a: any) => a.object.id === 'prey');
    herb.hearts = 9999;
    for (const a of sim.agents.filter((a: any) => a.object.category === 'predators'))
      Object.assign(a, {
        state: 'hunting',
        targetId: people[1].id,
        path: [{ x: 30, y: 25 }],
        hunger: 70,
      });
    const health = [prey.health, people[1].health];
    let entered = false;
    for (let i = 0; i < 120; i++) {
      sim.update(0.1);
      entered ||= sim.agents.some(
        (a: any) => a.object.category === 'predators' && inTowerZone(a.object, zones()),
      );
    }
    const wolf = sim.agents.find((a: any) => a.object.id === 'wolf');
    Object.assign(wolf.object, { x: 27, y: 27 });
    Object.assign(wolf, { sleeping: 120, state: 'sleeping', path: [] });
    sim.update(0.1);
    const step = Math.hypot(wolf.object.x - 27, wolf.object.y - 27);
    for (let i = 0; i < 120; i++) sim.update(0.1);
    return {
      entered,
      health,
      safeHealth: [prey.health, people[1].health],
      step,
      outside: !inTowerZone(wolf.object, zones()),
    };
  });
  expect(r.entered).toBe(false);
  expect(r.safeHealth).toEqual(r.health);
  expect(r.step).toBeGreaterThan(0);
  expect(r.step).toBeLessThanOrEqual(0.251);
  expect(r.outside).toBe(true);
});

test('věž má ovládání posádky a lučištník se vykreslí nahoře s lukem', async ({ page }) => {
  await page.evaluate(() => {
    const s = (window as any).prduch,
      origin = s.people[0];
    const tiles = [...s.world.tiles].sort(
      (a: any, b: any) =>
        Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y),
    );
    const t = tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'tower')),
      b = s.settlement.place('tower', t.x, t.y);
    b.progress = 1;
    s.people[0].inventory = [{ kind: 'bow', quantity: 1 }];
    s.drawSettlement();
    s.inspectBuilding(b);
  });
  await page.locator('[data-station="settler-0"]').click();
  const r = await page.evaluate(async () => {
    const { advanceSettler } = await import('/src/settlers.ts' as string),
      s = (window as any).prduch,
      p = s.people[0];
    for (let i = 0; i < 600 && !p.tower; i++) {
      s.settlement.update(0.1);
      advanceSettler(p, 0.1);
    }
    s.update(1000, 0);
    const b = s.settlement.buildings.find((b: any) => b.id === p.tower);
    s.inspectBuilding(b);
    const image = s.peopleSprites.get(p.id),
      ground = (p.x + p.y) * 20 - 1660;
    return {
      tower: p.tower,
      raised: image.y < ground - 100,
      visible: image.visible,
      depth: image.depth > s.buildingArt.get(b.id).depth,
      bow: s.heldItems.get(p.id).some((i: any) => i.visible && i.texture.key === 'held-bow'),
    };
  });
  expect(r.tower).toBeTruthy();
  expect(r.raised && r.visible && r.depth && r.bow).toBe(true);
  await expect(page.locator('#tower-range')).toContainText('12 políček');
  await page.locator('[data-descend="settler-0"]').click();
  expect(await page.evaluate(() => (window as any).prduch.people[0].tower ?? null)).toBeNull();
});

test('tower coverage follows placement and selection and clears afterwards', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { towerCoverage } = await import('/src/tower-defense.ts' as string),
      s = (window as any).prduch;
    const tile = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'tower')),
      b = s.settlement.place('tower', tile.x, tile.y);
    s.inspectBuilding(b);
    const selected = s.coverageKey,
      drawn = s.towerCoverageArt.commandBuffer.length;
    s.selectPerson(s.people[0].id);
    s.drawPlacement();
    const cleared = s.towerCoverageArt.commandBuffer.length;
    s.cameras.main.centerOn((tile.x - tile.y) * 40, (tile.x + tile.y) * 20 - 1660);
    s.placementPointer = { x: s.cameras.main.width / 2, y: s.cameras.main.height / 2 };
    s.startPlacement('tower');
    s.drawPlacement();
    const preview = s.coverageKey,
      previewDrawn = s.towerCoverageArt.commandBuffer.length;
    s.placementPointer = null;
    s.drawPlacement();
    const left = s.coverageKey;
    s.startPlacement(null);
    s.inspectBuilding(b);
    s.settlement.demolish(b.id);
    s.drawPlacement();
    const demolished = s.coverageKey;
    const world = {
      tiles: Array.from({ length: 31 * 31 }, (_, i) => ({ x: i % 31, y: Math.floor(i / 31) })),
    };
    const cells = towerCoverage(world as any, { x: 15, y: 15 });
    return {
      selected,
      expected: `${tile.x},${tile.y}`,
      drawn,
      cleared,
      preview,
      previewDrawn,
      left,
      demolished,
      edge: cells.some((c: any) => c.x === 27 && c.y === 15),
      outside: cells.some((c: any) => Math.hypot(c.x - 15, c.y - 15) > 12),
    };
  });
  expect(r.selected).toBe(r.expected);
  expect(r.drawn).toBeGreaterThan(0);
  expect(r.cleared).toBe(0);
  expect(r.preview).toBe(r.expected);
  expect(r.previewDrawn).toBeGreaterThan(0);
  expect(r.left).toBe('');
  expect(r.demolished).toBe('');
  expect(r.edge).toBe(true);
  expect(r.outside).toBe(false);
});
