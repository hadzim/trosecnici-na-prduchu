import { test, expect } from '@playwright/test';

test('sand and water slow people, carriers and walking or hunting animals', async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const results = await page.evaluate(async () => {
    const { advanceSettler } = await import('/src/settlers.ts' as string);
    const { WildlifeSimulation } = await import('/src/wildlife.ts' as string);
    const measure = (terrain: string, kind: string, mode: string) => {
      const tiles = Array.from({ length: 100 }, (_, i) => ({
        x: i % 10,
        y: Math.floor(i / 10),
        terrain,
        variant: 0,
      }));
      const world = {
        seed: 1,
        tiles,
        objects: [] as any[],
        tileAt: (x: number, y: number) => tiles[y * 10 + x],
      };
      if (kind === 'person' || kind === 'donkey-carrier') {
        const p = { kind, x: 2, y: 2, health: 100, path: [{ x: 3, y: 2 }] } as any;
        advanceSettler(p, 0.1, world);
        return p.x - 2;
      }
      world.objects.push({
        id: 'animal',
        kind,
        category: kind === 'wolf' ? 'predators' : 'animals',
        x: 2,
        y: 2,
        variant: 0,
      });
      const sim = new WildlifeSimulation(world as any, [], new Set()),
        agent = sim.agents[0];
      agent.path = [{ x: 3, y: 2 }];
      if (mode === 'chase') sim.chaseDown(agent, { x: 3, y: 2 }, 0.1, new Set());
      else sim.move(agent, 0.1, mode === 'run');
      return agent.object.x - 2;
    };
    return [
      ['person', 'walk'],
      ['donkey-carrier', 'walk'],
      ['sheep', 'walk'],
      ['sheep', 'run'],
      ['wolf', 'chase'],
    ].map(([kind, mode]) => ({
      kind,
      mode,
      dry: measure('grass', kind, mode),
      sand: measure('sand', kind, mode),
      wet: measure('shallows', kind, mode),
    }));
  });
  for (const r of results) {
    expect(r.dry, `${r.kind} ${r.mode}`).toBeGreaterThan(0);
    expect(r.sand).toBeCloseTo(r.dry * 0.8, 8);
    expect(r.wet).toBeCloseTo(r.dry / 2, 8);
  }
});
