import { expect, test } from '@playwright/test';

test('school panel sends a settler to study, upgrades to academy and releases a student', async ({
  page,
}) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    scene.scene.pause();
    const settlement = scene.settlement;
    const tile = scene.world.tiles.find(
      ({ x, y }: { x: number; y: number }) =>
        settlement.canPlace(x, y, 'school') &&
        scene.world.tileAt(x - 1, y)?.terrain === 'grass' &&
        !scene.blocked.has(`${x - 1},${y}`),
    );
    const school = settlement.place('school', tile.x, tile.y);
    school.progress = 1;
    Object.assign(scene.people[0], { x: tile.x - 1, y: tile.y, path: [] });
    scene.drawSettlement();
    scene.inspectBuilding(school);
  });
  const panel = page.locator('#school-detail');
  await expect(panel).toContainText('0 / 2 žáků');
  await expect(panel.getByRole('button', { name: 'Jáchym' })).toHaveCSS(
    'background-color',
    'rgb(37, 72, 74)',
  );
  await panel.getByRole('button', { name: 'Jáchym' }).click();
  await expect(panel.getByRole('button', { name: 'Kácení dřeva' })).toHaveCSS(
    'background-color',
    'rgb(37, 72, 74)',
  );
  await panel.getByRole('button', { name: 'Kácení dřeva' }).click();
  await expect(panel).toContainText('1 / 2 žáků');
  await expect(panel.locator('.school-student')).toContainText('Kácení dřeva');
  await panel.getByRole('button', { name: 'Vylepšit na akademii' }).click();
  await expect(panel).toContainText('Dodáno / potřeba');
  await page.evaluate(() => {
    const scene = (window as any).prduch;
    const school = scene.settlement.buildings.find((b: any) => b.kind === 'school');
    school.upgraded = true;
    delete school.upgrade;
    scene.drawSettlement();
    scene.hooks.settlement(scene.settlement);
  });
  await expect(page.locator('#building-detail h2')).toHaveText('Akademie');
  await expect(panel).toContainText('1 / 4 žáků · 8×');
  const saved = await page.evaluate(async () => {
    const { parseSave } = await import('/src/game-save.ts' as string);
    const scene = (window as any).prduch;
    const saved = parseSave(JSON.stringify(scene.snapshot()));
    return {
      study: saved.people[0].study,
      academy: saved.settlement.buildings.find((b: any) => b.kind === 'school').upgraded,
    };
  });
  expect(saved).toEqual({ study: 'chop', academy: true });
  await panel.getByRole('button', { name: 'Ukončit studium · Jáchym' }).click();
  await expect(panel).toContainText('0 / 4 žáků');
});
