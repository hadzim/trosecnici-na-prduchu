import { test, expect } from '@playwright/test';

test('automatika s lukem sama nezačne lovit', async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const s = (window as any).prduch;
    s.setMotion(true);
    s.scene.pause();
    s.selectPerson(s.people[0].id);
  });
  await expect(page.locator('#person-actions')).toBeVisible();
  await expect(page.locator('[data-action=hunt]')).toHaveCount(0);
  await expect(page.locator('#person-actions')).not.toContainText('Zabít zvíře');
  const result = await page.evaluate(() => {
    const s = (window as any).prduch,
      p = s.people[0];
    p.inventory = [{ kind: 'bow', quantity: 1 }];
    s.setAction('hunt');
    const rejected = p.action;
    const animal = s.world.objects.find((o: any) => o.category === 'animals'),
      health = animal.health;
    s.settlement.target(p, animal);
    for (let i = 0; i < 100; i++) s.settlement.update(0.1);
    const targeted = s.settlement.jobs.get(p.id)?.target === animal.id;
    s.setAction('auto');
    s.settlement.update(0.1);
    const autoTarget = s.settlement.jobs.get(p.id)?.target;
    return {
      rejected,
      targeted,
      healthUnchanged: animal.health === health,
      autoAnimal: s.world.objects.some((o: any) => o.id === autoTarget && o.category === 'animals'),
    };
  });
  expect(result).toEqual({
    rejected: 'move',
    targeted: false,
    healthUnchanged: true,
    autoAnimal: false,
  });
});
