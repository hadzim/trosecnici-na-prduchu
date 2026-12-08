import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
  });
});

test('přechod mezi břehem a mělčinou je plynulý a souš se neponořuje', async ({ page }) => {
  const depths = await page.evaluate(async () => {
    const { shallowWaterDepth } = await import('/src/shallow-water.ts' as string);
    const world = {
      tileAt: (x: number, y: number) => ({
        terrain: x === 1 && y === 0 ? 'shallows' : y === 1 ? 'pond' : 'sand',
      }),
    };
    return [0, 0.25, 0.5, 0.75, 1]
      .map((x) => shallowWaterDepth(world, { x, y: 0 }))
      .concat(shallowWaterDepth(world, { x: 1, y: 0.5 }), shallowWaterDepth(world, { x: 1, y: 1 }));
  });
  expect(depths).toEqual([0, 0.25, 0.5, 0.75, 1, 0.5, 0]);
});

test('postava se skutečně ponoří, skryté boty nejdou vybrat a nářadí následuje ruce', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { personHandOffsets } = await import('/src/person-art.ts' as string);
    const s = (window as any).prduch,
      p = s.people[0],
      sprite = s.peopleSprites.get(p.id);
    // This test controls movement directly; automatic deliveries must not assign paths.
    s.settlement.update = () => {};
    // Controlled neighbouring tiles, clear of other objects, for a real walk into water.
    const land = s.world.tiles.find(
      (t: any) => t.terrain === 'sand' && s.world.tileAt(t.x + 1, t.y)?.terrain === 'shallows',
    );
    Object.assign(p, {
      x: land.x,
      y: land.y,
      path: [],
      inventory: [{ kind: 'axe', quantity: 1 }],
      action: 'move',
    });
    s.update(1000, 0);
    const dry = {
      y: sprite.y,
      cropped: sprite.isCropped,
      toolY: s.heldItems.get(p.id).find((i: any) => i.visible).y,
    };
    p.path = [{ x: land.x + 1, y: land.y }];
    const depths: number[] = [];
    for (let i = 0; i < 80; i++) {
      s.update(1000, 50);
      const ground = (p.x + p.y) * 20 - 1660;
      depths.push(sprite.y - ground - 21);
      if (!p.path.length) break;
    }
    const wetGround = (p.x + p.y) * 20 - 1660,
      waterline = s.wading.waterlines.get(sprite);
    let hiddenHits = 0,
      hiddenPixels = 0,
      visibleHits = 0;
    for (let y = 0; y < sprite.height; y++)
      for (let x = 0; x < sprite.width; x++) {
        if ((s.textures.getPixelAlpha(x, y, sprite.texture.key, sprite.frame.name) ?? 0) <= 100)
          continue;
        const world = sprite
          .getWorldTransformMatrix()
          .transformPoint(x + 0.5 - sprite.displayOriginX, y + 0.5 - sprite.displayOriginY);
        const hit = s.imageHit(sprite, world.x, world.y);
        if (y >= waterline.bottom) {
          hiddenPixels++;
          if (hit) hiddenHits++;
        } else if (hit) visibleHits++;
      }
    const wet = {
      sink: sprite.y - wetGround - 21,
      cropped: sprite.isCropped,
      toolOffset: s.heldItems.get(p.id).find((i: any) => i.visible).y - sprite.y,
      handOffset: personHandOffsets(sprite.frame)[1].y,
      ripple: waterline.ripple.visible,
    };
    p.inventory.push({ kind: 'wood', quantity: 1 });
    s.update(1000, 0);
    const carrying = {
      cropped: sprite.isCropped,
      items: s.heldItems.get(p.id).filter((i: any) => i.visible).length,
    };
    Object.assign(p, { x: land.x, y: land.y, path: [] });
    s.update(1000, 0);
    const back = { y: sprite.y, cropped: sprite.isCropped, ripple: waterline.ripple.visible };
    const oldRipple = waterline.ripple;
    s.loadIsland(2406);
    const cleaned = !oldRipple.scene && !s.wading.waterlines.has(sprite);
    return { dry, wet, back, carrying, depths, hiddenHits, hiddenPixels, visibleHits, cleaned };
  });
  expect(result.dry.cropped).toBe(false);
  expect(result.depths.some((d) => d > 0 && d < 8)).toBe(true);
  expect(result.wet.sink).toBeCloseTo(8);
  expect(result.wet.cropped).toBe(true);
  expect(result.wet.ripple).toBe(true);
  expect(result.wet.toolOffset).toBeCloseTo(result.wet.handOffset);
  expect(result.hiddenPixels).toBeGreaterThan(0);
  expect(result.hiddenHits).toBe(0);
  expect(result.visibleHits).toBeGreaterThan(0);
  expect(result.carrying).toEqual({ cropped: true, items: 2 });
  expect(result.back).toEqual({ y: result.dry.y, cropped: false, ripple: false });
  expect(result.cleaned).toBe(true);
});

test('ponořují se i zvířata, mláďata a šelmy v různých animačních snímcích', async ({ page }) => {
  const result = await page.evaluate(() => {
    const s = (window as any).prduch,
      wet = s.world.tiles.find((t: any) => t.terrain === 'shallows');
    const dry = s.world.tiles.find((t: any) => t.terrain === 'sand');
    const issues: string[] = [],
      seen = new Set<string>();
    for (const a of s.wildlife.agents) {
      const p = a.object;
      if (seen.has(p.kind)) continue;
      seen.add(p.kind);
      Object.assign(a, { state: 'wandering', path: [], sleeping: 0, hearts: 0 });
      for (const age of [0, 9999])
        for (const direction of [0, 2]) {
          Object.assign(p, { x: dry.x, y: dry.y, age });
          s.syncWildlifeArt();
          const sprite = s.sprites.get(p.id),
            baseline = sprite.y - ((p.x + p.y) * 20 - 1660);
          Object.assign(p, { x: wet.x, y: wet.y });
          s.animalVisuals.set(p.id, {
            x: p.x,
            y: p.y,
            heading: direction,
            phase: 0,
            rest: 0,
            pose: 'idle',
            frame: 0,
          });
          s.syncWildlifeArt();
          const sink = sprite.y - ((p.x + p.y) * 20 - 1660) - baseline;
          if (
            !sprite.isCropped ||
            sink <= 0 ||
            sink > 6.01 ||
            !s.wading.waterlines.get(sprite)?.ripple.visible
          )
            issues.push(p.kind + ': missing immersion');
          if (sprite.flipX !== (direction === 2)) issues.push(p.kind + ': lost facing');
          a.state = 'sleeping';
          a.sleeping = 120;
          s.syncWildlifeArt(0.7);
          if (!sprite.isCropped || !sprite.frame.name.includes('rest'))
            issues.push(p.kind + ': missing resting immersion');
          Object.assign(a, { state: 'wandering', sleeping: 0 });
          Object.assign(p, { x: dry.x, y: dry.y });
          s.syncWildlifeArt(0.7);
          if (sprite.isCropped || s.wading.waterlines.get(sprite)?.ripple.visible)
            issues.push(p.kind + ': not restored on land');
        }
    }
    return { issues, species: seen.size };
  });
  expect(result.issues).toEqual([]);
  expect(result.species).toBe(10);
});
