import { test, expect } from '@playwright/test';
test('chosen factory models render and survive construction and demolition', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready', 'true');
  const result = await page.evaluate(async () => {
    const scene = (window as any).prduch;
    // @ts-ignore Vite serves the source module in this browser test.
    const { drawFactory, factoryArtHeight } = await import('/src/factory-art.ts');
    const results = [];
    for (const kind of ['smithy', 'foundry', 'toolshop']) {
      const g = scene.add.graphics({ x: 300, y: 300 }).setScale(3);
      for (const progress of [0.25, 0.5, 0.75, 1]) {
        drawFactory(g, kind, progress);
        const image = scene.children.list.find(
          (o: any) =>
            o.type === 'Image' &&
            o.texture?.key === `factory-c-open-window-${kind}-${Math.ceil(progress * 24)}`,
        );
        const source = image.texture.getSourceImage(),
          ctx = source.getContext('2d'),
          data = ctx.getImageData(0, 0, source.width, source.height).data;
        let count = 0,
          edge = false;
        for (let i = 3; i < data.length; i += 4)
          if (data[i]) {
            count++;
            const p = (i - 3) / 4,
              x = p % source.width,
              y = Math.floor(p / source.width);
            if (x === 0 || y === 0 || x === source.width - 1 || y === source.height - 1)
              edge = true;
          }
        results.push({
          count,
          edge,
          scale: image.scaleX,
          height: factoryArtHeight(kind, progress),
        });
      }
      drawFactory(g, kind, 0);
      const image = scene.children.list.find(
        (o: any) => o.texture?.key === `factory-c-open-window-${kind}-24`,
      );
      if (image.visible) throw Error('Parcel retains completed art');
      g.destroy();
      if (scene.children.list.includes(image)) throw Error('Demolition leaves art behind');
    }
    return results;
  });
  expect(result).toHaveLength(12);
  expect(result.every((r) => r.count > 1000 && !r.edge && r.scale === 0.5 && r.height >= 64)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
