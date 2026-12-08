import type { Page } from '@playwright/test';
export async function selectOnMap(page: Page, id = 'settler-0') {
  await page.evaluate((id) => {
    const s = (window as any).prduch,
      p = s.people.find((p: any) => p.id === id);
    s.cameras.main.setZoom(0.9).centerOn((p.x - p.y) * 40, (p.x + p.y) * 20 - 1660);
  }, id);
  await page.waitForTimeout(100);
  const point = await page.evaluate((id) => {
    const s = (window as any).prduch,
      p = s.people.find((p: any) => p.id === id),
      sprite = s.peopleSprites.get(id),
      c = s.cameras.main,
      rect = s.game.canvas.getBoundingClientRect();
    for (let dy = 100; dy >= 25; dy -= 3)
      for (let dx = -24; dx <= 24; dx += 3) {
        const x = c.width / 2 + (sprite.x + dx - c.scrollX - c.width / 2) * c.zoom,
          y = c.height / 2 + (sprite.y - dy - c.scrollY - c.height / 2) * c.zoom;
        if (s.pickPerson(x, y)?.id === id) return { x: x + rect.x, y: y + rect.y };
      }
    throw Error('No visible person');
  }, id);
  await page.mouse.click(point.x, point.y);
}
