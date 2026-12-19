import type Phaser from 'phaser';
import { poly } from './art';

export function pantryArtHeight(progress: number) {
  return progress >= 0.8 ? 104 : Math.max(44, 2 * wallHeight(progress));
}

function wallHeight(progress: number) {
  return Math.min(1, progress / 0.8) * 29;
}

export function drawPantry(g: Phaser.GameObjects.Graphics, progress: number) {
  if (progress <= 0) return;
  const h = wallHeight(progress);
  poly(g, [-32, 1, 0, 17, 0, 17 - h, -32, 1 - h], 0xad9b7c);
  poly(g, [0, 17, 32, 1, 32, 1 - h, 0, 17 - h], 0xd5c4a4);
  for (let z = 5; z < h; z += 6) {
    g.lineStyle(0.7, 0x746d59, 0.6);
    g.lineBetween(-32, 1 - z, 0, 17 - z);
    g.lineBetween(0, 17 - z, 32, 1 - z);
  }
  if (progress < 0.8) {
    poly(g, [-32, 1 - h, 0, -15 - h, 32, 1 - h, 0, 17 - h], 0xe9dbbc);
    return;
  }
  poly(g, [7, 13, 20, 7, 20, -14, 7, -8], 0x526557);
  poly(g, [9, 12, 18, 8, 18, -12, 9, -8], 0x84917d);
  g.fillStyle(0xe4c578);
  g.fillCircle(16, 0, 1);
  poly(g, [-35, -29, -17, -48, 17, -31, -1, -12], 0x577a66);
  poly(g, [-17, -48, 17, -31, 35, -29, 1, -46], 0x78947b);
  poly(g, [-1, -12, 17, -31, 35, -29], 0xaeba91);
  for (const x of [-10, -5, 0, 5, 10]) {
    g.lineStyle(0.7, 0xb7c4a2, 0.65);
    g.lineBetween(x - 15, -29 - (x + 10) * 0.55, x + 5, -19 - (x + 10) * 0.55);
  }
  g.fillStyle(0x824352);
  g.fillCircle(-11, -9, 1.8);
  g.fillCircle(-7, -7, 1.8);
  g.fillCircle(-10, -5, 1.8);
}
