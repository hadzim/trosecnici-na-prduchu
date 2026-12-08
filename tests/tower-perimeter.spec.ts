import { test, expect } from '@playwright/test';
test('placement outlines combined coverage without filling tiles or drawing interior boundaries', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const r = await page.evaluate(async () => {
    const { towerPerimeter, towerZones, TOWER_RADIUS } = await import(
        '/src/tower-defense.ts' as string
      ),
      { toWorld } = await import('/src/world.ts' as string);
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    const b = { id: 'outline-fixture', kind: 'tower', x: 30, y: 30, progress: 1, materials: {} };
    s.settlement.buildings.push(b);
    const p = s.people[0];
    p.tower = b.id;
    p.inventory = [{ kind: 'bow', quantity: 1 }];
    s.drawPlacement();
    const target = { x: 38, y: 30 },
      point = toWorld(target.x, target.y);
    s.cameras.main.centerOn(point.x, point.y);
    s.cameras.main.preRender();
    s.placementPointer = { x: s.cameras.main.width / 2, y: s.cameras.main.height / 2 };
    const art = s.towerCoverageArt,
      lines: number[][] = [];
    let fills = 0;
    const line = art.lineBetween.bind(art),
      fill = art.fillPoints.bind(art);
    art.lineBetween = (...coords: number[]) => {
      lines.push(coords);
      return line(...coords);
    };
    art.fillPoints = (...args: any[]) => {
      fills++;
      return fill(...args);
    };
    s.startPlacement('tower');
    const zones = [
      ...towerZones(s.settlement.buildings, s.people),
      { ...target, id: 'preview', radius: TOWER_RADIUS },
    ];
    const expected = towerPerimeter(s.world, zones).map((edge: any) => {
      const a = toWorld(edge.a.x, edge.a.y),
        b = toWorld(edge.b.x, edge.b.y);
      return [a.x, a.y, b.x, b.y];
    });
    const union = JSON.stringify(lines) === JSON.stringify(expected),
      hidden = !s.towerBoundaryArt.visible,
      count = lines.length;
    s.drawPlacement();
    const cached = lines.length === count;
    s.startPlacement(null);
    return {
      union,
      hidden,
      count,
      cached,
      fills,
      restored: s.towerBoundaryArt.visible,
      cleared: art.commandBuffer.length === 0,
    };
  });
  expect(r.union).toBe(true);
  expect(r.hidden).toBe(true);
  expect(r.count).toBeGreaterThan(0);
  expect(r.cached).toBe(true);
  expect(r.fills).toBe(0);
  expect(r.restored).toBe(true);
  expect(r.cleared).toBe(true);
});

test('overlapping towers have one union perimeter without interior edges', async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const r = await page.evaluate(async () => {
    const { towerPerimeter, inTowerZone } = await import('/src/tower-defense.ts' as string);
    const world = {
        tiles: Array.from({ length: 50 * 50 }, (_, i) => ({ x: i % 50, y: Math.floor(i / 50) })),
      },
      a = { id: 'a', x: 18, y: 25, radius: 12 },
      b = { id: 'b', x: 26, y: 25, radius: 12 },
      zones = [a, b];
    const edges = towerPerimeter(world, zones),
      single = towerPerimeter(world, [a]);
    const key = (e: any) => [`${e.a.x},${e.a.y}`, `${e.b.x},${e.b.y}`].sort().join(';');
    const boundaryOnly = edges.every((e: any) => {
      const x = (e.a.x + e.b.x) / 2,
        y = (e.a.y + e.b.y) / 2,
        cells =
          e.a.x === e.b.x
            ? [
                { x: x - 0.5, y },
                { x: x + 0.5, y },
              ]
            : [
                { x, y: y - 0.5 },
                { x, y: y + 0.5 },
              ];
      return cells.filter((c) => inTowerZone(c, zones)).length === 1;
    });
    return {
      empty: towerPerimeter(world, []).length,
      edges: edges.length,
      single: single.length,
      boundaryOnly,
      unique: new Set(edges.map(key)).size,
      duplicate: towerPerimeter(world, [a, a]).length,
    };
  });
  expect(r.empty).toBe(0);
  expect(r.edges).toBeGreaterThan(r.single);
  expect(r.edges).toBeLessThan(r.single * 2);
  expect(r.boundaryOnly).toBe(true);
  expect(r.unique).toBe(r.edges);
  expect(r.duplicate).toBe(r.single);
});
test('active protection stays outlined without selection and updates after the guard leaves', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 20000 });
  const r = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    const t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'tower')),
      b = s.settlement.place('tower', t.x, t.y);
    b.progress = 1;
    s.drawPlacement();
    const unguarded = s.towerBoundaryArt.commandBuffer.length;
    const p = s.people[0];
    Object.assign(p, { tower: b.id, inventory: [{ kind: 'bow', quantity: 1 }] });
    s.drawPlacement();
    const active = s.towerBoundaryArt.commandBuffer.length;
    s.inspectBuilding(b);
    s.selectPerson(null);
    s.selectObject(null);
    s.drawPlacement();
    const deselected = s.towerBoundaryArt.commandBuffer.length,
      fill = s.towerCoverageArt.commandBuffer.length;
    s.startPlacement('house');
    const placing = s.towerBoundaryArt.commandBuffer.length;
    s.startPlacement(null);
    s.cameras.main.setZoom(0.7);
    s.drawPlacement();
    const zoomed = s.towerBoundaryArt.commandBuffer.length;
    s.settlement.setAction(p, 'move');
    s.drawPlacement();
    const left = s.towerBoundaryArt.commandBuffer.length;
    p.tower = b.id;
    p.inventory = [{ kind: 'bow', quantity: 1 }];
    s.drawPlacement();
    s.settlement.demolish(b.id);
    s.drawPlacement();
    const demolished = s.towerBoundaryArt.commandBuffer.length;
    return {
      unguarded,
      active,
      deselected,
      fill,
      placing,
      zoomed,
      left,
      demolished,
      depth: s.towerBoundaryArt.depth,
    };
  });
  expect(r.unguarded).toBe(0);
  expect(r.active).toBeGreaterThan(0);
  expect(r.deselected).toBe(r.active);
  expect(r.fill).toBe(0);
  expect(r.placing).toBe(r.active);
  expect(r.zoomed).toBeGreaterThan(0);
  expect(r.left).toBe(0);
  expect(r.demolished).toBe(0);
  expect(r.depth).toBe(-9996);
});
