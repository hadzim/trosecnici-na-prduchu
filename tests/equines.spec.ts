import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 20000 });
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
  });
});
test('equines spawn as wild pairs on every island and have animated artwork', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { generateWorld, objectName } = await import('/src/world.ts' as string),
      { animalTraits, canTame } = await import('/src/animal-rules.ts' as string),
      { animalJuvenileAge } = await import('/src/game-time.ts' as string),
      s = (window as any).prduch;
    const maps = [1, 2406, 13579].map((seed) => {
      const w = generateWorld(seed);
      return ['horse', 'donkey'].map((kind) => {
        const a = w.objects.filter((o: any) => o.kind === kind);
        return {
          count: a.length,
          males: a.filter((o: any) => o.sex === 'male').length,
          females: a.filter((o: any) => o.sex === 'female').length,
          land: a.every((o: any) => w.tileAt(o.x, o.y)?.terrain === 'grass'),
          size: a[0]?.size,
        };
      });
    });
    const art = ['horse', 'donkey'].map((kind) => {
      const t = s.textures.get('animal-' + kind),
        source = t.getSourceImage(),
        ctx = source.getContext('2d');
      const hashes = ['idle-0', 'walk-2', 'run-3', 'rest-4'].map((pose) => {
        const f = t.get('1-' + pose),
          data = ctx.getImageData(f.cutX, f.cutY, f.cutWidth, f.cutHeight).data;
        let hash = 0;
        for (let i = 0; i < data.length; i += 4) hash = (Math.imul(hash, 31) + data[i]) >>> 0;
        return hash;
      });
      return { frames: t.getFrameNames().length, unique: new Set(hashes).size };
    });
    const names = ['horse', 'donkey'].map((kind) =>
      ['male', 'female', 'baby'].map((sex) =>
        objectName({
          kind,
          sex: sex === 'baby' ? 'female' : sex,
          age: sex === 'baby' ? 0 : animalJuvenileAge(kind),
        }),
      ),
    );
    return {
      maps,
      art,
      names,
      tame: ['horse', 'donkey', 'sheep'].every(canTame),
      wild: !canTame('wolf') && !canTame('deer'),
      speed: animalTraits('horse').speed > animalTraits('donkey').speed,
    };
  });
  expect(
    result.maps
      .flat()
      .every((a) => a.count >= 4 && a.males >= 2 && a.females >= 2 && a.land && a.size > 0),
  ).toBe(true);
  expect(result.art.every((a) => a.frames === 90 && a.unique === 4)).toBe(true);
  expect(result.names).toEqual([
    ['H\u0159ebec', 'Klisna', 'H\u0159\u00edb\u011b'],
    ['Osel', 'Oslice', 'Osl\u00e1tko'],
  ]);
  expect(result.tame && result.wild && result.speed).toBe(true);
});
test('horse and donkey are tamed with rope, fill the stable and are released by demolition', async ({
  page,
}) => {
  const r = await page.evaluate(async () => {
    const { Settlement } = await import('/src/settlement.ts' as string),
      { advanceSettler } = await import('/src/settlers.ts' as string),
      { animalJuvenileAge } = await import('/src/game-time.ts' as string);
    const p = structuredClone((window as any).prduch.people[0]);
    Object.assign(p, {
      x: 4,
      y: 5,
      path: [],
      inventory: [{ kind: 'rope', quantity: 1 }],
      action: 'catch',
    });
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
      variant: 0,
    }));
    const objects: any[] = [
      { id: 'wreck', kind: 'wreck', category: 'landmarks', x: 1, y: 1, variant: 0 },
      ...['horse', 'donkey', 'horse'].map((kind, i) => ({
        id: kind + i,
        kind,
        category: 'animals',
        x: 5 + i * 2,
        y: 5,
        variant: 0,
        sex: i ? 'female' : 'male',
        age: animalJuvenileAge(kind),
      })),
    ];
    const world = {
        seed: 1,
        objects,
        tiles,
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
      },
      sim = new Settlement(world, [p], new Set(['1,1']), []),
      b = sim.place('stable', 12, 3);
    b.progress = 1;
    sim.storages[0].items.wood = 3;
    sim.expandCorral(b.id);
    const targeted = sim.target(p, objects[1]);
    for (let i = 0; i < 1000 && !b.animals?.length; i++) {
      sim.update(0.1);
      advanceSettler(p, 0.1);
    }
    // The handler now returns from the pen; explicitly select the donkey rather than
    // relying on its old distance from the capture site.
    sim.setAction(p, 'catch');
    sim.target(p, objects[2]);
    for (let i = 0; i < 1000 && (b.animals?.length ?? 0) < 2; i++) {
      sim.update(0.1);
      advanceSettler(p, 0.1);
    }
    const captured = b.animals.map((a: any) => ({ id: a.id, kind: a.kind, health: a.health })),
      remaining = world.objects.filter((o: any) => o.category === 'animals').map((o: any) => o.id),
      rope = p.inventory.some((i: any) => i.kind === 'rope');
    sim.demolish(b.id);
    return {
      targeted,
      captured,
      remaining,
      rope,
      released: sim.released.map((a: any) => a.kind).sort(),
    };
  });
  expect(r.targeted && r.rope).toBe(true);
  expect(r.captured.map((a: any) => a.kind)).toEqual(['horse', 'donkey']);
  expect(r.captured.every((a: any) => a.health > 0)).toBe(true);
  expect(r.remaining).toEqual(['horse2']);
  expect(r.released).toEqual(['donkey', 'horse']);
});
for (const kind of ['horse', 'donkey'])
  test(`${kind} breeds and grows in a cared-for stable`, async ({ page }) => {
    const r = await page.evaluate(async (kind) => {
      const { Settlement } = await import('/src/settlement.ts' as string),
        { GESTATION, JUVENILE } = await import('/src/game-time.ts' as string),
        { animalTraits } = await import('/src/animal-rules.ts' as string);
      const tiles = Array.from({ length: 400 }, (_, i) => ({
          x: i % 20,
          y: Math.floor(i / 20),
          terrain: 'grass',
          variant: 0,
        })),
        world = {
          seed: 1,
          tiles,
          objects: [{ id: 'wreck', kind: 'wreck', category: 'landmarks', x: 0, y: 0, variant: 0 }],
          tileAt: (x: number, y: number) =>
            x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
        };
      const sim = new Settlement(world, [], new Set(['0,0']), []),
        b = sim.place('stable', 2, 2);
      b.progress = 1;
      sim.storages[0].items.wood = 6;
      sim.expandCorral(b.id);
      sim.expandCorral(b.id);
      b.animals = ['male', 'female'].map((sex, i) => ({
        id: kind + i,
        kind,
        sex,
        age: JUVENILE,
        health: animalTraits(kind).maxHealth,
        hunger: 0,
        thirst: 0,
        fear: 0,
        fatigue: 0,
        pregnancy: null,
        breedingCooldown: 0,
      }));
      for (let i = 0; i < (GESTATION + 2) * 10; i++) sim.update(0.1);
      const baby = b.animals.find((a: any) => a.id.includes('-young-')),
        youngAge = baby?.age;
      for (let i = 0; i < (JUVENILE + 1) * 10; i++) sim.update(0.1);
      return {
        count: b.animals.length,
        kind: baby?.kind,
        young: youngAge < JUVENILE,
        grown: baby?.age >= JUVENILE,
        healthy: b.animals.every(
          (a: any) => a.health > 0 && (a.hunger ?? 0) < 60 && (a.thirst ?? 0) < 60,
        ),
      };
    }, kind);
    expect(r).toEqual({ count: 3, kind, young: true, grown: true, healthy: true });
  });
