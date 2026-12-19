import type Phaser from 'phaser';
import { poly } from './art';
import type { Building } from './definitions';

export function harborArtHeight(building: Building) {
  const ship = building.ship?.progress ?? 0;
  return ship >= 0.65 ? 123 : ship > 0 ? 53 : 36;
}

export function drawHarbor(g: Phaser.GameObjects.Graphics, building: Building) {
  if (building.progress <= 0) return;
  const deck = Math.min(1, building.progress * 1.4);
  g.lineStyle(3, 0x64513c);
  for (const [x, y] of [
    [-35, -1],
    [-7, 13],
    [14, 2],
    [-13, -12],
  ]) {
    g.lineBetween(x, y - 9 * deck, x, y + 4);
  }
  if (building.progress < 0.3) return;
  poly(g, [-36, -4, -7, 11, 17, -1, 17, 3, -7, 15, -36, 0], 0x735137);
  poly(g, [-36, -4, -12, -16, 17, -1, -7, 11], 0xc49b63);
  for (let i = 1; i < 7; i++) {
    const offset = i * 4;
    g.lineStyle(0.7, 0x846045);
    g.lineBetween(-36 + offset, -4 + offset / 2, -12 + offset, -16 + offset / 2);
  }
  if (building.progress >= 1) {
    g.lineStyle(2, 0x654730);
    g.lineBetween(-35, -1, -35, -9);
    g.lineBetween(-7, 13, -7, 4);
  }
  const progress = building.ship?.progress ?? 0;
  if (progress <= 0) return;

  const height = 3 + 9 * Math.min(1, progress / 0.65);
  poly(
    g,
    [-10, -4, 17, 9, 44, -4, 51, -14, 44, -14 - height, 17, 9 - height, -10, -4 - height],
    0x855138,
  );
  poly(
    g,
    [-10, -4 - height, 8, -20 - height, 34, -26 - height, 51, -14 - height, 17, 9 - height],
    0xc69b66,
  );
  poly(
    g,
    [1, -8 - height, 11, -17 - height, 34, -22 - height, 43, -15 - height, 17, 3 - height],
    0xab784b,
  );
  g.lineStyle(1.3, 0xe2b979);
  g.lineBetween(-10, -4 - height, 17, 9 - height);
  g.lineBetween(17, 9 - height, 51, -14 - height);
  if (progress < 0.65) return;

  const sailTop = -52 - 6 * progress;
  g.lineStyle(2, 0x654730);
  g.lineBetween(21, -22, 21, sailTop);
  poly(g, [23, sailTop + 4, 43, -28, 23, -24], 0xf0e3bf);
  poly(g, [25, sailTop + 8, 41, -29, 26, -28], 0xe0cda0);
  poly(g, [19, sailTop + 9, 5, -31, 19, -25], 0xdbc69e);
  if (progress >= 1) poly(g, [21, sailTop, 33, sailTop + 3, 21, sailTop + 7], 0xca7958);
}
