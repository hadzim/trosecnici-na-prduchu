import { test, expect } from '@playwright/test';

test('zvířata mají české názvy samců, samic a mláďat', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const names = await page.evaluate(async () => {
    const { objectName } = await import('/src/world.ts' as string);
    return ['deer', 'sheep', 'boar', 'hare', 'wolf', 'bear', 'tiger', 'jaguar'].map((kind) =>
      ['male', 'female', 'baby'].map((sex) =>
        objectName({ kind, sex: sex === 'baby' ? 'female' : sex, age: sex === 'baby' ? 0 : 10000 }),
      ),
    );
  });
  expect(names).toEqual([
    ['Jelen', 'Laň', 'Kolouch'],
    ['Beran', 'Ovečka', 'Jehně'],
    ['Divočák', 'Bachyně', 'Sele'],
    ['Zajíc', 'Zaječice', 'Zajíček'],
    ['Vlk', 'Vlčice', 'Vlče'],
    ['Medvěd', 'Medvědice', 'Medvídě'],
    ['Tygr', 'Tygřice', 'Tygří mládě'],
    ['Jaguár', 'Samice jaguára', 'Mládě jaguára'],
  ]);
});

test('po páření se mládě narodí po březosti i bez otce, ztráta matky březost ukončí', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const { animalTraits: rawTraits } = await import('/src/animal-rules.ts' as string);
    const { calendarLifeCycle } = await import('/src/game-time.ts' as string);
    const animalTraits = (kind: any) => calendarLifeCycle(rawTraits(kind));
    return ['father', 'mother'].map((victim) => {
      const objects: any[] = [
        { id: 'mother', kind: 'sheep', category: 'animals', x: 4, y: 4, sex: 'female', variant: 0 },
        { id: 'father', kind: 'sheep', category: 'animals', x: 5, y: 4, sex: 'male', variant: 0 },
      ];
      const world = {
          seed: 1,
          objects,
          tileAt: (x: number, y: number) =>
            x >= 0 && y >= 0 && x < 12 && y < 12 ? { x, y, terrain: 'grass' } : undefined,
        },
        sim = new WildlifeSimulation(world, [], new Set());
      sim.agents.forEach((a: any) => {
        a.breedingCooldown = 0;
        a.hunger = 0;
        a.thirst = 0;
        a.fear = 0;
        a.fatigue = 0;
      });
      sim.update(0.1);
      const hearts = sim.agents.map((a: any) => a.hearts),
        gestation = animalTraits('sheep').gestation;
      objects.find((o) => o.id === victim).health = 0;
      sim.update(gestation - 0.2);
      const early = world.objects.some((o: any) => o.motherId);
      sim.update(0.3);
      return { victim, hearts, early, babies: world.objects.filter((o: any) => o.motherId).length };
    });
  });
  expect(result).toEqual([
    { victim: 'father', hearts: [5, 5], early: false, babies: 1 },
    { victim: 'mother', hearts: [5, 5], early: false, babies: 0 },
  ]);
});

test('každá mapa začíná párem od každé šelmy a oběma pohlavími zvířat', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const issues = await page.evaluate(async () => {
    const { generateWorld } = await import('/src/world.ts' as string),
      issues: string[] = [];
    for (const seed of [1, 42, 2406, 999999]) {
      const world = generateWorld(seed),
        wreck = world.objects.find((o: any) => o.kind === 'wreck');
      for (const kind of ['wolf', 'bear', 'tiger', 'jaguar']) {
        const pair = world.objects.filter((o: any) => o.kind === kind);
        if (pair.length !== 2 || new Set(pair.map((o: any) => o.sex)).size !== 2)
          issues.push(`${seed}: missing pair ${kind}`);
        if (pair.some((o: any) => Math.hypot(o.x - wreck.x, o.y - wreck.y) < 14))
          issues.push('predator near landing');
      }
      for (const kind of ['sheep', 'boar', 'deer', 'hare'])
        if (
          new Set(world.objects.filter((o: any) => o.kind === kind).map((o: any) => o.sex)).size !==
          2
        )
          issues.push('missing females ' + kind);
      if (world.objects.filter((o: any) => o.kind === 'hare').length < 6)
        issues.push('too few hares');
    }
    return issues;
  });
  expect(issues).toEqual([]);
});

test('po jídle šelma dvě minuty spí, nehýbe se a neútočí', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const issues = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string),
      { GESTATION } = await import('/src/game-time.ts' as string),
      issues: string[] = [];
    for (const kind of ['wolf', 'bear', 'tiger', 'jaguar']) {
      const hunter = { id: 'hunter', kind, category: 'predators', x: 2, y: 2, variant: 0 },
        sheep = { id: 'sheep', kind: 'sheep', category: 'animals', x: 3, y: 2, variant: 0 };
      const world = {
        seed: 1,
        objects: [hunter, sheep],
        tileAt: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < 8 && y < 8 ? { x, y, terrain: 'grass' } : undefined,
      };
      const blocked = new Set<string>();
      for (let x = 0; x < 8; x++)
        for (let y = 0; y < 8; y++) if (y !== 2 || (x !== 2 && x !== 3)) blocked.add(`${x},${y}`);
      const people: any[] = [],
        sim = new WildlifeSimulation(world, people, blocked);
      const run = (seconds: number) => {
        for (let i = 0; i < Math.round(seconds * 20); i++) sim.update(0.05);
      };
      run(4);
      const agent = sim.agents[0];
      if (agent.state !== 'eating') issues.push('no meal ' + kind);
      run(11);
      if (agent.state !== 'sleeping') issues.push('no sleep ' + kind);
      const p = structuredClone((window as any).prduch.people[0]);
      Object.assign(p, { id: 'alone', x: 3, y: 2, health: 100 });
      people.push(p);
      const position = { x: hunter.x, y: hunter.y },
        remaining = agent.sleeping;
      run(remaining - 0.1);
      if (
        agent.state !== 'sleeping' ||
        p.health !== 100 ||
        hunter.x !== position.x ||
        hunter.y !== position.y
      )
        issues.push('acted while sleeping ' + kind);
      run(4);
      if (agent.state === 'sleeping' || p.health === 100) issues.push('did not wake ' + kind);
    }
    return issues;
  });
  expect(issues).toEqual([]);
});

test('páry všech druhů mají mládě po březosti, mládě dospěje podle druhu a další březost respektuje vytrvalost druhu', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const issues = await page.evaluate(async () => {
    const { WildlifeSimulation, isJuvenile } = await import('/src/wildlife.ts' as string);
    const { animalTraits: rawTraits } = await import('/src/animal-rules.ts' as string);
    const { calendarLifeCycle } = await import('/src/game-time.ts' as string);
    const animalTraits = (kind: any) => calendarLifeCycle(rawTraits(kind));
    const issues: string[] = [];
    for (const kind of ['sheep', 'boar', 'deer', 'hare', 'wolf', 'bear', 'tiger', 'jaguar']) {
      const category = ['sheep', 'boar', 'deer', 'hare'].includes(kind) ? 'animals' : 'predators',
        traits = animalTraits(kind);
      const objects: any[] = [
        { id: 'mother', kind, category, x: 4, y: 4, variant: 0, sex: 'female' },
        { id: 'father', kind, category, x: 5, y: 4, variant: 0, sex: 'male' },
      ];
      const world = {
          seed: 123,
          objects,
          tileAt: (x: number, y: number) =>
            x >= 0 && y >= 0 && x < 12 && y < 12 ? { x, y, terrain: 'grass' } : undefined,
        },
        sim = new WildlifeSimulation(world, [], new Set());
      const parents = () =>
        sim.agents.filter((a: any) => a.object.id === 'mother' || a.object.id === 'father');
      const step = (breedingCooldown: number) => {
        for (const a of sim.agents) {
          a.hunger = 0;
          a.thirst = 0;
          a.fear = 0;
          a.fatigue = 0;
          a.breedingCooldown = 999;
        }
        for (const a of parents()) {
          a.object.x = a.object.id === 'mother' ? 4 : 5;
          a.object.y = 4;
          a.path = [];
          a.hunger = 0;
          a.thirst = 0;
          a.fear = 0;
          a.fatigue = 0;
          a.breedingCooldown = breedingCooldown;
        }
        sim.update(0.1);
      };
      const run = (seconds: number) => {
        for (let i = 0; i < Math.round(seconds * 10); i++) step(0);
      };
      const grow = (seconds: number) => {
        for (let i = 0; i < Math.round(seconds * 10); i++) step(999);
      };
      step(0);
      const mother = parents().find((a: any) => a.object.id === 'mother');
      if (mother.pregnancy === null) issues.push('no mating ' + kind);
      const gestation = mother.pregnancy ?? traits.gestation,
        recovery = mother.breedingCooldown,
        expectedRecovery = traits.breedRecovery * 0.5;
      if (Math.abs(recovery - expectedRecovery) > 0.5) issues.push('recovery duration ' + kind);
      grow(gestation - 0.3);
      if (world.objects.length !== 2) issues.push('early birth ' + kind);
      grow(0.5);
      const baby = world.objects.find((o: any) => o.motherId === 'mother');
      if (!baby) {
        issues.push('no baby ' + kind);
        continue;
      }
      if (
        !isJuvenile(baby) ||
        !['male', 'female'].includes(baby.sex) ||
        !world.tileAt(baby.x, baby.y)
      )
        issues.push('invalid baby ' + kind);
      if (world.objects.length !== 3) issues.push('duplicate birth ' + kind);
      grow(traits.juvenile - 0.3);
      if (!isJuvenile(baby)) issues.push('grew early ' + kind);
      grow(0.5);
      if (isJuvenile(baby)) issues.push('did not grow ' + kind);
      if (mother.pregnancy !== null) issues.push('mother pregnant too soon ' + kind);
      run(0.2);
      if (mother.pregnancy === null) issues.push('no next mating ' + kind);
      grow(gestation - 0.3);
      if (world.objects.length !== 3) issues.push('second birth too soon ' + kind);
      grow(0.5);
      if (world.objects.length !== 4) issues.push('no next baby ' + kind);
      if (new Set(world.objects.map((o: any) => o.id)).size !== world.objects.length)
        issues.push('duplicate ID ' + kind);
    }
    return issues;
  });
  expect(issues).toEqual([]);
});

test('bez vhodného dospělého partnera, plného žaludku nebo bezpečného místa mládě nevznikne', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const issues = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string),
      { GESTATION } = await import('/src/game-time.ts' as string),
      issues: string[] = [];
    for (const situation of [
      'same-sex',
      'different-kind',
      'young',
      'far',
      'asleep',
      'hungry',
      'blocked',
    ]) {
      const objects: any[] = [
        { id: 'mother', kind: 'sheep', category: 'animals', x: 4, y: 4, sex: 'female', variant: 0 },
        { id: 'father', kind: 'sheep', category: 'animals', x: 5, y: 4, sex: 'male', variant: 0 },
      ];
      if (situation === 'same-sex') objects[1].sex = 'female';
      if (situation === 'different-kind') objects[1].kind = 'deer';
      if (situation === 'young') objects[1].age = 0;
      if (situation === 'far') objects[1].x = 10;
      const world = {
          seed: 1,
          objects,
          tileAt: (x: number, y: number) =>
            x >= 0 && y >= 0 && x < 12 && y < 12 ? { x, y, terrain: 'grass' } : undefined,
        },
        blocked = new Set<string>();
      if (situation === 'blocked')
        for (let x = 0; x < 12; x++)
          for (let y = 0; y < 12; y++)
            if (y !== 4 || (x !== 4 && x !== 5)) blocked.add(`${x},${y}`);
      const sim = new WildlifeSimulation(world, [], blocked);
      sim.agents.forEach((a: any) => {
        a.breedingCooldown = 0;
        a.hunger = 0;
        a.thirst = 0;
        a.fear = 0;
        a.fatigue = 0;
      });
      if (situation === 'asleep') {
        sim.agents[0].state = 'sleeping';
        sim.agents[0].sleeping = 120;
      }
      if (situation === 'hungry') sim.agents[0].hunger = 90;
      sim.update(0.1);
      if (world.objects.length !== 2) issues.push(situation);
      if (situation !== 'blocked' && sim.agents.some((a: any) => a.pregnancy !== null))
        issues.push('invalid mating ' + situation);
      if (situation === 'blocked') {
        sim.update(GESTATION + 1);
        if (world.objects.length !== 2) issues.push('unsafe birth');
        blocked.delete('4,5');
        sim.update(0.1);
        if (world.objects.length !== 3) issues.push('birth not retried');
      }
    }
    return issues;
  });
  expect(issues).toEqual([]);
});

test('mládě jde vybrat, spící šelma leží s bublinou a pauza zastaví nové časovače', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.locator('#toggle-motion').click();
  const ids = await page.evaluate(() => {
    const s = (window as any).prduch,
      t = s.world.tiles.find((t: any) => s.settlement.canPlace(t.x, t.y, 'warehouse'));
    const parents = s.wildlife.agents.filter((a: any) => a.object.kind === 'sheep').slice(0, 2),
      wolf = s.wildlife.agents.find((a: any) => a.object.kind === 'wolf');
    parents.forEach((a: any, i: number) => {
      Object.assign(a.object, { x: t.x + i, y: t.y, sex: i ? 'male' : 'female' });
      a.path = [];
      a.breedingCooldown = 0;
      a.hunger = 0;
      a.thirst = 0;
      a.fear = 0;
      a.fatigue = 0;
    });
    Object.assign(wolf.object, { x: t.x + 2, y: t.y + 2 });
    Object.assign(wolf, { state: 'sleeping', sleeping: 500, eating: 0, path: [] });
    s.wildlife.agents = [...parents, wolf];
    s.world.objects = s.world.objects.filter(
      (o: any) =>
        !['animals', 'predators'].includes(o.category) ||
        s.wildlife.agents.some((a: any) => a.object.id === o.id),
    );
    s.wildlife.update(0.1);
    s.syncWildlifeArt();
    const hearts = s.heartBubbles.size,
      beforeBirth = s.world.objects.filter((o: any) => o.category === 'animals').length;
    s.wildlife.immigrate = () => {};
    const events: any[] = [];
    for (let i = 0; i < 1801; i++) {
      for (const a of s.wildlife.agents) {
        a.hunger = 0;
        a.thirst = 0;
        a.fear = 0;
        a.fatigue = 0;
        a.think = 999;
      }
      events.push(...s.wildlife.update(0.1));
    }
    const baby = events.find((e: any) => e.type === 'born').baby;
    s.syncWildlifeArt(0.8);
    for (const [id, sprite] of s.sprites) if (id !== baby.id) sprite.setVisible(false);
    s.cameras.main.setZoom(2).centerOn((baby.x - baby.y) * 40, (baby.x + baby.y) * 20 - 1660 - 35);
    return { baby: baby.id, wolf: wolf.object.id, hearts, beforeBirth };
  });
  expect(ids.hearts).toBe(2);
  expect(ids.beforeBirth).toBe(2);
  await page.waitForTimeout(100);
  const presentation = await page.evaluate((ids) => {
    const s = (window as any).prduch,
      b = s.sprites.get(ids.baby),
      w = s.sprites.get(ids.wolf);
    return {
      small: b.scaleX < 1,
      lying: String(w.frame.name).endsWith('rest-4'),
      bubble: s.sleepBubbles.has(ids.wolf),
    };
  }, ids);
  expect(presentation).toEqual({ small: true, lying: true, bubble: true });
  const point = await page.evaluate((id) => {
    const s = (window as any).prduch,
      sprite = s.sprites.get(id),
      c = s.cameras.main,
      r = s.game.canvas.getBoundingClientRect();
    for (let dy = 5; dy < 100; dy += 2)
      for (let dx = -40; dx < 40; dx += 2) {
        const x = c.width / 2 + (sprite.x + dx - c.scrollX - c.width / 2) * c.zoom,
          y = c.height / 2 + (sprite.y - dy - c.scrollY - c.height / 2) * c.zoom;
        if (s.pickObject(x, y)?.id === id) return { x: x + r.x, y: y + r.y };
      }
    throw Error('No baby pixel');
  }, ids.baby);
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#wildlife-state')).toContainText('Mládě');
  await expect(page.locator('#object-detail h2')).toHaveText('Jehně');
  const timers = () =>
    page.evaluate((ids) => {
      const s = (window as any).prduch;
      return {
        age: s.world.objects.find((o: any) => o.id === ids.baby).age,
        sleep: s.wildlife.agents.find((a: any) => a.object.id === ids.wolf).sleeping,
      };
    }, ids);
  const paused = await timers();
  await page.waitForTimeout(200);
  expect(await timers()).toEqual(paused);
  await page.locator('#toggle-motion').click();
  await page.waitForTimeout(200);
  const running = await timers();
  expect(running.age).toBeGreaterThan(paused.age);
  expect(running.sleep).toBeLessThan(paused.sleep);
  const adult = await page.evaluate((ids) => {
    const s = (window as any).prduch;
    s.world.objects.find((o: any) => o.id === ids.baby).age = 360;
    const w = s.wildlife.agents.find((a: any) => a.object.id === ids.wolf);
    w.state = 'wandering';
    w.sleeping = 0;
    s.syncWildlifeArt();
    return {
      scale: s.sprites.get(ids.baby).scaleX,
      bubble: s.sleepBubbles.has(ids.wolf),
      sex: s.world.objects.find((o: any) => o.id === ids.baby).sex,
    };
  }, ids);
  expect(adult.scale).toBe(1);
  expect(adult.bubble).toBe(false);
  await expect(page.locator('#object-detail h2')).toHaveText(
    adult.sex === 'female' ? 'Ovečka' : 'Beran',
  );
});
