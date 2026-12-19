import { expect, test } from '@playwright/test';
import { selectOnMap } from './map-input';

test.beforeEach(async ({ page }) => {
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.evaluate(() => (window as any).prduch.setMotion(true));
});

test('přehled ukazuje všechny postavy a průběžně aktualizuje zdraví a činnost', async ({
  page,
}) => {
  await page.locator('#sidebar-map-button').click();
  await page.locator('#people-menu-button').click();
  await expect(page.locator('#map-detail')).toHaveCount(0);
  await expect(page.locator('#people-menu-button svg')).toHaveCount(1);
  const rows = page.locator('[data-select-person]');
  await expect(rows).toHaveCount(10);
  await expect(rows.locator('strong')).toHaveText([
    'Jáchym',
    'Kryštof',
    'Éďa',
    'Štěpa',
    'Anička',
    'Justýnka',
    'Mirunka',
    'Lída',
    'Adinka',
    'Hynek',
  ]);
  await expect(rows.first().locator('.people-health')).toHaveText('100 / 100');
  await expect(rows.first().locator('.people-activity')).not.toBeEmpty();
  await rows.first().focus();
  // Keep the worker's next destination far enough away to observe its current journey.
  await page.evaluate(() => {
    const person = (window as any).prduch.people[0];
    person.health = 32;
    person.workStatus = 'Nese dřevo do skladu';
    person.path = [{ x: person.x + 5, y: person.y }];
  });
  await expect(rows.first().locator('.people-health')).toHaveText('32 / 100');
  await expect(rows.first().locator('.people-activity')).toHaveText('Nese dřevo do skladu');
  await expect(rows.first()).toHaveAttribute('data-health', 'low');
  await expect(rows.first()).toBeFocused();
  expect(await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await page.screenshot({ path: '.preview/prehled-postav.png' });
  await page.locator('#build-menu-button').click();
  await expect(page.locator('#people-menu')).toHaveCount(0);
  await expect(page.locator('#build-menu')).toBeVisible();
});

test('výběr ze seznamu otevře stejný detail i ovládání jako výběr na mapě', async ({ page }) => {
  await selectOnMap(page, 'settler-2');
  const detail = await page.locator('#person-detail').textContent();
  await page.locator('#people-menu-button').click();
  await expect(page.locator('#person-detail')).toHaveCount(0);
  await page.locator('[data-select-person="settler-2"] strong').click();
  await expect(page.locator('#people-menu')).toHaveCount(0);
  await expect(page.locator('#person-detail')).toHaveText(detail!);
  expect(await page.evaluate(() => (window as any).prduch.selectedPerson?.id)).toBe('settler-2');
  await page.locator('[data-action=build]').click();
  await expect(page.locator('[data-action=build]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as any).prduch.people[2].action)).toBe('build');
});

test('dovednosti jsou vidět u postavy a posila se po roce objeví v přehledu', async ({ page }) => {
  const newcomer = await page.evaluate(async () => {
    const { SECONDS_PER_YEAR, days } = await import('/src/game-time.ts' as string);
    const scene = (window as any).prduch;
    scene.scene.pause();
    scene.people[0].skills = { chop: SECONDS_PER_YEAR + days(21) };
    scene.selectPerson(scene.people[0].id);
    scene.calendar.elapsed = SECONDS_PER_YEAR - 0.02;
    scene.update(1000, 50);
    return scene.people.at(-1).name;
  });
  await expect(page.locator('#game-date')).toHaveText('2. rok, 1. měsíc, 1. týden, 1. den');
  await expect(page.locator('#person-skill-summary')).toHaveText('Kácení dřeva · úroveň 2 · +20 %');
  const skills = page.getByRole('button', { name: 'Dovednosti', exact: true });
  await expect(skills).toBeInViewport();
  await skills.click();
  await expect(skills).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#person-actions')).toBeHidden();
  await expect(page.locator('#person-skills [data-skill]')).toHaveCount(9);
  await expect(page.locator('[data-skill=chop] strong')).toHaveText('Úroveň 2 · +20 %');
  await expect(page.locator('[data-skill=chop] small')).toHaveText('21 / 336 dní');
  await expect(page.locator('[data-skill=build] strong')).toHaveText('Úroveň 1 · +0 %');
  await page.locator('#people-menu-button').click();
  await page.getByRole('button', { name: 'Další postavy' }).click();
  const row = page.locator('[data-select-person=arrival-1]');
  await expect(row.locator('strong')).toHaveText(newcomer);
  await row.click();
  await expect(page.locator('#person-detail h3')).toHaveText(newcomer);
});

test('dovednosti mají vlastní posuvník a ovládání postavy zůstává vidět', async ({ page }) => {
  const skills = page.getByRole('region', { name: 'Dovednosti postavy' });
  const skillsButton = page.getByRole('button', { name: 'Dovednosti', exact: true });
  const lastSkill = skills.locator('[data-skill=carry]');

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 480 });
    if (width === 390) await page.locator('#menu-toggle').click();
    await page.locator('#people-menu-button').click();
    await page.locator('[data-select-person=settler-0]').click();
    await skillsButton.click();
    const headerTop = (await skillsButton.boundingBox())!.y;
    await expect(lastSkill).not.toBeInViewport();

    if (width === 1280) {
      await skills.hover();
      await page.mouse.wheel(0, 1000);
    } else {
      await skills.focus();
      await skills.press('ArrowDown');
      await expect.poll(() => skills.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await skills.press('End');
    }

    await expect(lastSkill).toBeInViewport();
    await expect(skillsButton).toBeInViewport();
    expect((await skillsButton.boundingBox())!.y).toBe(headerTop);
    expect(await page.locator('#context-content').evaluate((el) => el.scrollTop)).toBe(0);
  }
});

for (const height of [667, 844]) {
  test(`přehled a výběr fungují na mobilu bez posouvání menu (${height})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height });
    await page.locator('#menu-toggle').click();
    await page.locator('#people-menu-button').click();
    await expect(page.locator('#sidebar')).toHaveClass(/open/);
    await expect(page.locator('[data-select-person]')).toHaveCount(10);
    expect(
      await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight),
    ).toBe(true);
    await expect(page.locator('[data-select-person="settler-9"]')).toBeInViewport();
    await page.locator('[data-select-person="settler-9"]').click();
    await expect(page.locator('#person-detail h3')).toHaveText('Hynek');
    await expect(page.locator('#person-actions')).toBeVisible();
    await page.getByRole('button', { name: 'Dovednosti', exact: true }).click();
    await expect(page.locator('[data-skill=carry]')).toBeInViewport();
    expect(
      await page.locator('#sidebar').evaluate((el) => el.scrollHeight <= el.clientHeight),
    ).toBe(true);
    expect(await page.evaluate(() => (window as any).prduch.selectedPerson?.id)).toBe('settler-9');
  });
}
