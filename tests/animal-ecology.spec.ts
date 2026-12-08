import { test, expect } from '@playwright/test';

test('býložravci pijí, spásají trávu a bobule je nasytí rychleji', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const tiles = (size = 16) =>
      Array.from({ length: size * size }, (_, i) => ({
        x: i % size,
        y: Math.floor(i / size),
        terrain: 'grass',
        variant: 0,
      }));
    const world = (objects: any[], map = tiles()) => ({
      seed: 1,
      objects,
      tiles: map,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 16 && y < 16 ? map[y * 16 + x] : undefined,
    });
    const run = (sim: any, seconds: number) => {
      for (let i = 0; i < Math.round(seconds * 10); i++) sim.update(0.1);
    };
    const out: any = {};
    {
      const map = tiles();
      map[5 * 16 + 6].terrain = 'pond';
      const sheep = { id: 'thirsty', kind: 'sheep', category: 'animals', x: 5, y: 5, variant: 0 };
      const sim = new WildlifeSimulation(world([sheep], map), [], new Set());
      sim.agents[0].hunger = 0;
      sim.agents[0].thirst = 90;
      run(sim, 2);
      out.afterDrink = sim.agents[0].thirst;
    }
    {
      const sheep = { id: 'hungry', kind: 'sheep', category: 'animals', x: 5, y: 5, variant: 0 };
      const sim = new WildlifeSimulation(world([sheep]), [], new Set());
      sim.agents[0].hunger = 90;
      sim.agents[0].thirst = 0;
      run(sim, 1.5);
      out.afterGrass = sim.agents[0].hunger;
    }
    {
      const sheep = { id: 'hungry', kind: 'sheep', category: 'animals', x: 5, y: 5, variant: 0 };
      const berry = { id: 'bush', kind: 'berries', category: 'berries', x: 5, y: 6, variant: 0 };
      const sim = new WildlifeSimulation(world([sheep, berry]), [], new Set());
      sim.agents[0].hunger = 70;
      sim.agents[0].thirst = 0;
      run(sim, 1.5);
      out.afterBerries = sim.agents[0].hunger;
    }
    return out;
  });
  expect(result.afterDrink).toBeLessThan(40);
  expect(result.afterGrass).toBeGreaterThan(50);
  expect(result.afterBerries).toBeLessThan(40);
  expect(result.afterBerries).toBeLessThan(result.afterGrass);
});

test('síla a hrozba zranění rozhodují, zda šelma zaútočí, a požírání ji zraní', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const { animalTraits } = await import('/src/animal-rules.ts' as string);
    const tiles = Array.from({ length: 144 }, (_, i) => ({
      x: i % 12,
      y: Math.floor(i / 12),
      terrain: 'grass',
      variant: 0,
    }));
    const world = (objects: any[]) => ({
      seed: 1,
      objects,
      tiles,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 12 && y < 12 ? tiles[y * 12 + x] : undefined,
    });
    const run = (sim: any, seconds: number) => {
      const events: any[] = [];
      for (let i = 0; i < Math.round(seconds * 20); i++) events.push(...sim.update(0.05));
      return events;
    };
    const out: any = {};
    {
      const mother = {
        id: 'mother',
        kind: 'boar',
        category: 'animals',
        x: 5,
        y: 5,
        sex: 'female',
        variant: 0,
      };
      const babies = [
        {
          id: 'b1',
          kind: 'boar',
          category: 'animals',
          x: 6,
          y: 5,
          age: 0,
          motherId: 'mother',
          variant: 0,
        },
        {
          id: 'b2',
          kind: 'boar',
          category: 'animals',
          x: 5,
          y: 6,
          age: 0,
          motherId: 'mother',
          variant: 0,
        },
      ];
      const sim = new WildlifeSimulation(world([mother, ...babies]), [], new Set());
      out.motherStrength = sim.strength(sim.agents.find((a: any) => a.object.id === 'mother'));
      out.baseStrength = animalTraits('boar').strength;
    }
    {
      const wolf = { id: 'wolf', kind: 'wolf', category: 'predators', x: 2, y: 5, variant: 0 },
        boar = { id: 'boar', kind: 'boar', category: 'animals', x: 3, y: 5, variant: 0 };
      const sim = new WildlifeSimulation(world([wolf, boar]), [], new Set());
      sim.agents[0].hunger = 70;
      run(sim, 3);
      out.boarAfterWolf = sim.agents.find((a: any) => a.object.id === 'boar')?.object.health ?? 0;
    }
    {
      const wolf = { id: 'wolf', kind: 'wolf', category: 'predators', x: 2, y: 5, variant: 0 },
        boar = { id: 'boar', kind: 'boar', category: 'animals', x: 3, y: 5, variant: 0 };
      const sim = new WildlifeSimulation(world([wolf, boar]), [], new Set());
      Object.assign(sim.agents[0].object, { health: 20 });
      Object.assign(sim.agents[0], { hunger: 70 });
      run(sim, 3);
      out.boarAfterWeakWolf =
        sim.agents.find((a: any) => a.object.id === 'boar')?.object.health ?? 0;
    }
    {
      const wolf = { id: 'wolf', kind: 'wolf', category: 'predators', x: 2, y: 5, variant: 0 },
        sheep = { id: 'sheep', kind: 'sheep', category: 'animals', x: 3, y: 5, variant: 0 };
      const sim = new WildlifeSimulation(world([wolf, sheep]), [], new Set());
      sim.agents[0].hunger = 70;
      const events = run(sim, 3);
      const agent = sim.agents.find((a: any) => a.object.id === 'wolf');
      out.eaten = events.some((event: any) => event.type === 'eaten');
      out.hunterHealth = agent.object.health;
      out.hunterHunger = agent.hunger;
    }
    return out;
  });
  expect(result.motherStrength).toBeGreaterThan(result.baseStrength * 1.5);
  expect(result.boarAfterWolf).toBeLessThan(70);
  expect(result.boarAfterWeakWolf).toBe(70);
  expect(result.eaten).toBe(true);
  expect(result.hunterHealth).toBeLessThan(80);
  expect(result.hunterHunger).toBeLessThan(10);
});

test('poslední pár kořisti je chráněn a vyhynulý druh doplní noví jedinci', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
      variant: 0,
    }));
    const world = (objects: any[]) => ({
      seed: 1,
      objects,
      tiles,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
    });
    const run = (sim: any, seconds: number) => {
      const events: any[] = [];
      for (let i = 0; i < Math.round(seconds * 10); i++) events.push(...sim.update(0.1));
      return events;
    };
    const out: any = {};
    {
      const sheep = [
        { id: 'sheep-a', kind: 'sheep', category: 'animals', x: 3, y: 5, variant: 0 },
        { id: 'sheep-b', kind: 'sheep', category: 'animals', x: 9, y: 9, variant: 0 },
      ];
      const deer = Array.from({ length: 4 }, (_, i) => ({
        id: `deer-${i}`,
        kind: 'deer',
        category: 'animals',
        x: 16,
        y: 2 + i,
        variant: 0,
      }));
      const wolf = { id: 'wolf', kind: 'wolf', category: 'predators', x: 2, y: 5, variant: 0 };
      const sim = new WildlifeSimulation(world([wolf, ...sheep, ...deer]), [], new Set());
      sim.agents.find((a: any) => a.object.id === 'wolf').hunger = 70;
      run(sim, 3);
      out.sheepHealth = sim.agents.find((a: any) => a.object.id === 'sheep-a')?.object.health;
    }
    {
      const loneWolf = {
        id: 'lone',
        kind: 'wolf',
        category: 'predators',
        x: 3,
        y: 3,
        sex: 'male',
        variant: 0,
      };
      const sim = new WildlifeSimulation(world([loneWolf]), [], new Set());
      const events = run(sim, 45.2);
      const wolves = sim.agents.filter((a: any) => a.object.kind === 'wolf');
      out.wolfSexes = wolves.map((a: any) => a.object.sex).sort();
      out.arrivals = events.filter((event: any) => event.type === 'arrived').length;
      out.hares = sim.agents.filter((a: any) => a.object.kind === 'hare').length;
    }
    return out;
  });
  expect(result.sheepHealth).toBe(40);
  expect(result.wolfSexes).toEqual(['female', 'male']);
  expect(result.arrivals).toBeGreaterThan(0);
  expect(result.hares).toBe(2);
});

test('vyčerpané zvíře už jen chodí, čerstvé zvíře sprintuje', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const tiles = Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      terrain: 'grass',
      variant: 0,
    }));
    const world = (objects: any[]) => ({
      seed: 1,
      objects,
      tiles,
      tileAt: (x: number, y: number) =>
        x >= 0 && y >= 0 && x < 20 && y < 20 ? tiles[y * 20 + x] : undefined,
    });
    const sprintDistance = (fatigue: number) => {
      const hare = { id: 'hare', kind: 'hare', category: 'animals', x: 5, y: 5, variant: 0 },
        wolf = { id: 'wolf', kind: 'wolf', category: 'predators', x: 10, y: 5, variant: 0 };
      const sim = new WildlifeSimulation(world([hare, wolf]), [], new Set());
      const agent = sim.agents.find((a: any) => a.object.id === 'hare');
      Object.assign(agent, {
        fatigue,
        fear: 100,
        think: 1,
        state: 'fleeing',
        path: [
          { x: 4, y: 5 },
          { x: 3, y: 5 },
          { x: 2, y: 5 },
          { x: 1, y: 5 },
        ],
      });
      sim.agents.find((a: any) => a.object.id === 'wolf').hunger = 0;
      const start = { x: agent.object.x, y: agent.object.y };
      sim.update(0.2);
      return Math.hypot(agent.object.x - start.x, agent.object.y - start.y);
    };
    return { fresh: sprintDistance(0), tired: sprintDistance(55) };
  });
  expect(result.fresh).toBeGreaterThan(0.5);
  expect(result.tired).toBeLessThan(0.3);
});
