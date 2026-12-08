import { test, expect } from '@playwright/test';

test('human steps follow distance, face all directions, and stop on idle or teleport', async ({
  page,
}) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const r = await page.evaluate(async () => {
    const { advancePersonVisual } = await import('/src/person-art.ts' as string);
    const p = { x: 0, y: 0, health: 100 } as any,
      visual = advancePersonVisual(p, undefined, 0),
      frames = new Set<number>();
    for (let i = 0; i < 24; i++) {
      p.x += 0.04;
      advancePersonVisual(p, visual, 0.03);
      frames.add(visual.frame);
    }
    const phase = visual.phase;
    advancePersonVisual(p, visual, 1);
    const idle = !visual.moving && visual.frame === 0 && visual.phase === phase;
    p.x += 10;
    advancePersonVisual(p, visual, 0.03);
    const teleport = !visual.moving && visual.phase === phase;
    const headings = [];
    for (let i = 0; i < 8; i++) {
      const p = { x: 0, y: 0, health: 100 } as any,
        v = advancePersonVisual(p, undefined, 0);
      p.x = Math.cos((i * Math.PI) / 4) * 0.1;
      p.y = Math.sin((i * Math.PI) / 4) * 0.1;
      advancePersonVisual(p, v, 0.05);
      headings.push(v.heading);
    }
    const a = { x: 0, y: 0, health: 100 } as any,
      b = { ...a },
      va = advancePersonVisual(a, undefined, 0),
      vb = advancePersonVisual(b, undefined, 0);
    a.x = b.x = 0.1;
    advancePersonVisual(a, va, 0.01);
    advancePersonVisual(b, vb, 0.1);
    return { frames: frames.size, idle, teleport, headings, equalSpeed: va.phase === vb.phase };
  });
  expect(r).toEqual({
    frames: 8,
    idle: true,
    teleport: true,
    headings: [0, 1, 2, 3, 4, 5, 6, 7],
    equalSpeed: true,
  });
});

test('all eight people have changing leg silhouettes and hands carry goods through their steps', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
  const r = await page.evaluate(async () => {
    const { createPersonTextures, personTexture, personHandOffsets } = await import(
        '/src/person-art.ts' as string
      ),
      s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    s.settlement.update = () => {};
    const issues: string[] = [],
      legs = [];
    for (const p of s.people) {
      createPersonTextures(s, p);
      const texture = s.textures.get(personTexture(p)),
        context = texture.source[0].image.getContext('2d');
      const a = texture.get('0-walk-2'),
        b = texture.get('0-walk-6');
      const first = context.getImageData(a.cutX, a.cutY + 95, 128, 40).data,
        second = context.getImageData(b.cutX, b.cutY + 95, 128, 40).data;
      let changed = 0;
      for (let i = 0; i < first.length; i += 4)
        if (
          first[i] !== second[i] ||
          first[i + 1] !== second[i + 1] ||
          first[i + 2] !== second[i + 2] ||
          first[i + 3] !== second[i + 3]
        )
          changed++;
      legs.push({ name: p.name, changed, frames: texture.getFrameNames().length });
    }
    const p = s.people[0];
    Object.assign(p, {
      x: 40,
      y: 40,
      path: [{ x: 42, y: 40 }],
      inventory: [
        { kind: 'axe', quantity: 1 },
        { kind: 'wood', quantity: 1 },
      ],
      action: 'move',
    });
    s.update(1000, 0);
    const frames = new Set<string>();
    for (let i = 0; i < 30; i++) {
      s.update(1030 + i * 30, 30);
      const body = s.peopleSprites.get(p.id),
        hands = personHandOffsets(body.frame),
        items = s.heldItems.get(p.id);
      frames.add(body.frame.name);
      for (let index = 0; index < 2; index++) {
        const item = items[index],
          hand = hands[index];
        if (
          !item.visible ||
          Math.abs(item.x - body.x - hand.x * (body.flipX ? -1 : 1)) > 0.01 ||
          Math.abs(item.y - body.y - hand.y) > 0.01
        )
          issues.push('detached cargo');
      }
    }
    const count = s.textures
      .getTextureKeys()
      .filter((key: string) => key.startsWith('person-')).length;
    for (let i = 0; i < 50; i++) s.update(3000 + i * 30, 30);
    const stable =
      count ===
      s.textures.getTextureKeys().filter((key: string) => key.startsWith('person-')).length;
    p.path = [];
    s.update(5000, 30);
    const body = s.peopleSprites.get(p.id),
      idle = String(body.frame.name).includes('idle');
    // Verify pixel-accurate picking uses the current atlas frame, including mirroring.
    s.world.objects = [];
    s.sprites.clear();
    s.people.splice(1);
    s.cameras.main.setZoom(1).centerOn(body.x, body.y - 40);
    s.cameras.main.preRender();
    let hit = false;
    for (let dy = 10; dy < 100; dy += 3)
      for (let dx = -25; dx < 25; dx += 3) {
        const c = s.cameras.main,
          x = body.x + dx - c.scrollX,
          y = body.y - dy - c.scrollY;
        if (s.pickPerson(x, y)?.id === p.id) hit = true;
      }
    return { legs, frames: frames.size, issues, stable, idle, hit };
  });
  for (const p of r.legs) {
    expect(p.changed, p.name).toBeGreaterThan(15);
    expect(p.frames).toBe(45);
  }
  expect(r.frames).toBeGreaterThan(6);
  expect(r.issues).toEqual([]);
  expect(r.stable).toBe(true);
  expect(r.idle).toBe(true);
  expect(r.hit).toBe(true);
});
