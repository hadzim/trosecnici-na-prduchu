import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.goto('/factory-designs.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 30000 });
});

test('devět různých návrhů se vykreslí bez oříznutí', async ({ page }) => {
  await expect(page.locator('.design-section')).toHaveCount(3);
  await expect(page.locator('.design-card')).toHaveCount(9);
  const canvases = await page.locator('canvas').evaluateAll((nodes) =>
    nodes.map((node) => {
      const canvas = node as HTMLCanvasElement,
        data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      let opaque = 0,
        edge = false,
        hash = 2166136261;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3]) {
          opaque++;
          const pixel = i / 4,
            x = pixel % canvas.width,
            y = Math.floor(pixel / canvas.width);
          if (x === 0 || y === 0 || x === canvas.width - 1 || y === canvas.height - 1) edge = true;
        }
        hash = Math.imul(hash ^ data[i], 16777619) >>> 0;
      }
      return { faces: Number(canvas.dataset.faces), opaque, edge, hash };
    }),
  );
  expect(canvases.every((c) => c.faces > 100 && c.opaque > 10000 && !c.edge)).toBe(true);
  expect(new Set(canvases.map((c) => c.hash)).size).toBe(9);
});

test('z každé budovy lze vybrat jednu variantu a výběr funguje na mobilu', async ({ page }) => {
  await expect(page.locator('#copy-selection')).toBeDisabled();
  await page.locator('[data-select=smithy-A]').click();
  await page.locator('[data-select=smithy-B]').click();
  await page.locator('[data-select=foundry-A]').click();
  await page.locator('[data-select=toolshop-C]').click();
  await expect(page.locator('[aria-pressed=true]')).toHaveCount(3);
  await expect(page.locator('[data-select=smithy-A]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#selection-summary')).toHaveText(
    'Kovárna: B · Slévárna: A · Nářaďovna: C',
  );
  await expect(page.locator('#copy-selection')).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page.locator('#copy-selection')).toBeInViewport();
});
