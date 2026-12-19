import type Phaser from 'phaser';
import { poly } from './art';

export function marketArtHeight(progress: number) {
  return progress >= 0.65 ? 125 : 66;
}

export function drawMarket(g: Phaser.GameObjects.Graphics, progress: number) {
  if (progress <= 0) return;
  poly(g, [-36, 0, 0, -18, 36, 0, 0, 18], 0xcbb591);
  poly(g, [-36, 0, 0, 18, 36, 0, 36, 3, 0, 21, -36, 3], 0x947656);
  if (progress < 0.2) return;

  const postHeight = Math.min(1, (progress - 0.2) / 0.45) * 28;
  for (const [x, y] of [
    [0, -16],
    [-30, -1],
    [29, 0],
    [1, 13],
  ]) {
    g.fillStyle(0x69432e).fillRect(x - 1.5, y - postHeight, 3, postHeight);
    g.fillStyle(0xaf7c4c).fillRect(x - 1.5, y - postHeight, 1, postHeight);
  }
  poly(g, [-27, 0, -5, 11, -5, 6, -27, -5], 0x9b8166);
  poly(g, [-5, 11, 5, 6, 5, 1, -5, 6], 0x775e4a);
  poly(g, [-27, -5, -17, -10, 5, 1, -5, 6], 0xe7d2ab);
  if (progress < 0.65) return;

  for (let i = 0; i < 6; i++) {
    const x = i * 6;
    const y = i * 3;
    const light = i % 2 === 0;
    poly(
      g,
      [-36 + x, -27 + y, -30 + x, -24 + y, 6 + x, -30 + y, x, -33 + y],
      light ? 0xf1dfae : 0xb85b43,
    );
    poly(
      g,
      [-36 + x, -27 + y, -30 + x, -24 + y, -30 + x, -20 + y, -36 + x, -23 + y],
      light ? 0xdbc38e : 0x954432,
    );
  }
  poly(g, [0, -33, 36, -15, 36, -11, 0, -29], 0x914936);
  if (progress < 1) return;

  poly(g, [12, 8, 24, 2, 24, -6, 12, 0], 0x95633b);
  poly(g, [5, 4, 12, 8, 12, 0, 5, -4], 0xac7847);
  poly(g, [5, -4, 17, -10, 24, -6, 12, 0], 0xd0a367);
  g.lineStyle(0.7, 0x67452e);
  g.lineBetween(13, 5, 23, 0);
  g.lineBetween(13, 3, 23, -2);
}
