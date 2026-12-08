import { test, expect } from '@playwright/test';

test('zvířata krokují podle uražené vzdálenosti, mění směr a při spánku skládají nohy', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    const a = s.wildlife.agents.find((a: any) => a.object.kind === 'wolf'),
      p = a.object;
    Object.assign(a, { state: 'wandering', path: [], sleeping: 0, eating: 0, hearts: 0 });
    s.syncWildlifeArt();
    const sprite = s.sprites.get(p.id),
      ground = sprite.y;
    const walk = [];
    for (let i = 0; i < 6; i++) {
      p.x += 0.1;
      s.syncWildlifeArt(0.1);
      walk.push(sprite.frame.name);
    }
    const idle = [];
    for (let i = 0; i < 3; i++) {
      s.syncWildlifeArt(0.1);
      idle.push(sprite.frame.name);
    }
    a.state = 'hunting';
    p.x += 0.1;
    s.syncWildlifeArt(0.05);
    const run = sprite.frame.name;
    const directions = [];
    for (const [x, y] of [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ]) {
      p.x += x * 0.05;
      p.y += y * 0.05;
      s.syncWildlifeArt(0.1);
      directions.push(`${sprite.frame.name.split('-')[0]}:${sprite.flipX}`);
    }
    a.state = 'sleeping';
    a.sleeping = 120;
    const lying = [];
    for (let i = 0; i < 5; i++) {
      s.syncWildlifeArt(0.14);
      lying.push(sprite.frame.name);
    }
    const resting = {
      frame: sprite.frame.name,
      x: sprite.x,
      y: sprite.y,
      scaleX: sprite.scaleX,
      scaleY: sprite.scaleY,
      top: sprite.frame.customData.silhouetteTop,
    };
    a.state = 'wandering';
    a.sleeping = 0;
    const waking = [];
    for (let i = 0; i < 5; i++) {
      s.syncWildlifeArt(0.11);
      waking.push(sprite.frame.name);
    }
    return {
      walk,
      idle,
      run,
      directions,
      lying,
      waking,
      resting,
      standingTop: sprite.frame.customData.silhouetteTop,
      ground,
    };
  });
  expect(new Set(result.walk).size).toBeGreaterThanOrEqual(5);
  expect(result.walk.every((name: string) => name.includes('-walk-'))).toBe(true);
  expect(result.idle.every((name: string) => name.endsWith('-idle-0'))).toBe(true);
  expect(result.run).toContain('-run-');
  expect(new Set(result.directions).size).toBe(8);
  expect(new Set(result.lying).size).toBe(5);
  expect(result.resting.frame).toContain('-rest-4');
  expect(result.resting.scaleY / result.resting.scaleX).toBeCloseTo(1, 1);
  expect(result.resting.top).toBeGreaterThan(result.standingTop + 10);
  expect(new Set(result.waking).size).toBeGreaterThanOrEqual(4);
  expect(result.waking.at(-1)).toContain('-idle-0');
});

test('animované atlasové snímky jdou vybírat i v otočeném a ležícím stavu a pauza je zastaví', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(() => {
    const s = (window as any).prduch;
    s.scene.pause();
    const issues: string[] = [],
      seen = new Set();
    for (const agent of s.wildlife.agents) {
      const object = agent.object;
      const style = s.sprites.get(object.id).texture.key;
      if (seen.has(style)) continue;
      seen.add(style);
      for (const heading of [0, 1, 2, 3, 4, 5, 6, 7])
        for (const [pose, frame] of [
          ['walk', 3],
          ['run', 2],
          ['rest', 4],
        ]) {
          s.animalVisuals.set(object.id, {
            x: object.x,
            y: object.y,
            heading,
            phase: 0,
            rest: pose === 'rest' ? 1 : 0,
            pose,
            frame,
          });
          // Use the real frame selector, and verify alpha picking on that atlas cell.
          const dirs = [0, 1, 0, 3, 4, 5, 4, 3],
            mirrors = [false, false, true, false, false, false, true, true];
          const sprite = s.sprites.get(object.id),
            key = sprite.texture.key;
          sprite.setTexture(key, `${dirs[heading]}-${pose}-${frame}`).setFlipX(mirrors[heading]);
          const f = sprite.frame,
            source = f.source.image,
            c = document.createElement('canvas');
          c.width = f.width;
          c.height = f.height;
          const ctx = c.getContext('2d')!;
          ctx.drawImage(source, f.cutX, f.cutY, f.width, f.height, 0, 0, f.width, f.height);
          const rgba = ctx.getImageData(0, 0, f.width, f.height).data;
          let hits = 0,
            misses = 0;
          for (let y = 0; y < f.height; y += 12)
            for (let x = 0; x < f.width; x += 12) {
              const localX = (sprite.flipX ? f.width - 0.5 - x : x + 0.5) - sprite.displayOriginX,
                localY = y + 0.5 - sprite.displayOriginY;
              const world = sprite.getWorldTransformMatrix().transformPoint(localX, localY);
              const hit = s.imageHit(sprite, world.x, world.y),
                opaque = rgba[(y * f.width + x) * 4 + 3] > 100;
              if (opaque && hit) hits++;
              if (!opaque && !hit) misses++;
              if (hit !== opaque) issues.push(`${object.kind} ${heading} ${pose}: wrong atlas hit`);
            }
          if (!hits || !misses)
            issues.push(`${object.kind}: missing silhouette or transparent margin`);
          if (source.width > 2048 || source.height > 2048) issues.push('oversized mobile texture');
        }
    }
    s.syncWildlifeArt();
    s.scene.resume();
    s.setMotion(true);
    return { issues };
  });
  expect(result.issues).toEqual([]);
  const frozen = () =>
    page.evaluate(() => {
      const s = (window as any).prduch;
      return [...s.sprites.values()].map((p: any) => [
        p.texture.key,
        p.frame.name,
        p.x,
        p.y,
        p.scaleX,
        p.scaleY,
      ]);
    });
  const before = await frozen();
  await page.waitForTimeout(250);
  expect(await frozen()).toEqual(before);
});
