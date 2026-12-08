import Phaser from 'phaser';
import { BuildingMesh as Shelter, type V } from './isometric-building-art';

const WIDTH = 320,
  HEIGHT = 256,
  RESOLUTION = 2;
const WOOD = 0xa3794d,
  LIGHT = 0xc8a373,
  DARK = 0x6f523a,
  STONE = 0xbbb69c;

function hay(s: Shelter, x: number, y: number, z: number, w = 0.6, d = 0.5) {
  s.box(x, y, z, w, d, 0.3, 0xc7a252);
  s.box(x + 0.025, y + 0.025, z + 0.3, w - 0.05, d - 0.05, 0.04, 0xe1c16d);
  for (const u of [0.22, 0.73])
    s.box(x + w * u, y - 0.008, z + 0.005, 0.022, d + 0.016, 0.31, 0xa88743);
}

function shelter(stage: number) {
  const s = new Shelter();
  s.box(0, 0, 0.03, 3, 2, 0.13, STONE);
  for (let i = 0; i < 10; i++)
    s.box(0.04 + i * 0.292, 0.04, 0.17, 0.276, 1.91, 0.03, i % 2 ? 0xb29565 : 0xc1a474);
  if (stage < 2) return s;
  const growth = stage === 2 ? 0.55 : 1;
  s.box(0.03, 0.03, 0.2, 2.94, 0.11, 1.46 * growth, WOOD);
  s.box(0.02, 0.03, 0.2, 0.1, 1.88, 0.75 * growth, WOOD);
  for (let x = 0; x < 10; x++)
    s.box(x * 0.29 + 0.05, 0.145, 0.22, 0.02, 0.025, 1.35 * growth, DARK);
  for (const x of [0.02, 1.45, 2.88])
    for (const y of [0.04, 1.87]) {
      s.box(x, y, 0.2, 0.13, 0.13, (y < 1 ? 1.67 : 1.24) * growth, DARK);
      s.box(x - 0.02, y - 0.02, 0.17, 0.17, 0.17, 0.17, STONE);
    }
  if (stage < 3) return s;
  s.box(0.01, 1.86, 1.43, 3, 0.16, 0.13, LIGHT);
  s.box(0.01, 0.02, 1.83, 3, 0.14, 0.13, LIGHT);
  s.box(1.46, 0.17, 0.2, 0.08, 1.6, 0.62, WOOD);
  for (const x of [0.2, 1.7]) {
    for (const z of [0.37, 0.65]) s.beam([x, 1.97, z], [x + 1.06, 1.97, z], 0.075, LIGHT);
    s.beam([x, 1.97, 0.28], [x + 1.06, 1.97, 0.72], 0.055, WOOD);
  }
  if (stage < 4) return s;
  for (const x of [0.08, 1.51, 2.94]) {
    s.beam([x, 0.07, 1.86], [x, 2.01, 1.48], 0.12, LIGHT);
    s.beam([x, 1.91, 1.05], [x, 1.5, 1.5], 0.09, WOOD);
  }
  hay(s, 0.3, 0.3, 0.2, 0.6, 0.54);
  hay(s, 0.36, 0.33, 0.54, 0.48, 0.46);
  hay(s, 1.8, 0.35, 0.2, 0.64, 0.62);
  s.box(1.8, 1.25, 0.2, 0.73, 0.28, 0.22, WOOD);
  s.box(1.85, 1.28, 0.42, 0.63, 0.22, 0.035, 0xd7bd65);
  if (stage < 5) return s;
  const roofZ = (y: number) => 2.01 - (y + 0.12) * 0.193;
  const roofPoint = (x: number, y: number, lift = 0): V => [x, y, roofZ(y) + lift];
  const rows = stage === 5 ? 4 : 8,
    dy = 2.28 / 8,
    dx = 3.28 / 16;
  const endY = -0.12 + rows * dy + 0.035;
  s.face(
    [
      roofPoint(-0.14, -0.12),
      roofPoint(3.14, -0.12),
      roofPoint(3.14, endY),
      roofPoint(-0.14, endY),
    ],
    0x795b37,
  );
  // Staggered, overlapping wooden shingles with individual ends and grain.
  for (let row = 0; row < rows; row++)
    for (let column = -1; column < 16; column++) {
      const x = Math.max(-0.14, -0.14 + (column + (row % 2) * 0.5) * dx),
        X = Math.min(3.14, -0.14 + (column + 1 + (row % 2) * 0.5) * dx - 0.008);
      if (X <= x) continue;
      const y = -0.12 + row * dy,
        Y = y + dy + 0.035,
        lift = 0.04;
      const color = [0xb68b53, 0xa87a46, 0xc0985c, 0xaf834b][(column + row * 3 + 12) % 4];
      s.face(
        [
          roofPoint(x, y, lift),
          roofPoint(X, y, lift),
          roofPoint(X, Y, lift),
          roofPoint(x, Y, lift),
        ],
        color,
      );
      s.face(
        [
          roofPoint(x, Y, lift),
          roofPoint(X, Y, lift),
          roofPoint(X, Y, 0.005),
          roofPoint(x, Y, 0.005),
        ],
        0x82613b,
        [0, 1, 0],
      );
      if ((column + row) % 3 === 0) {
        const u = x + (X - x) * 0.35;
        s.face(
          [
            roofPoint(u, y + 0.04, lift + 0.001),
            roofPoint(u + 0.009, y + 0.04, lift + 0.001),
            roofPoint(u + 0.009, Y - 0.03, lift + 0.001),
            roofPoint(u, Y - 0.03, lift + 0.001),
          ],
          0x937043,
        );
      }
    }
  if (stage === 6) {
    s.beam([-0.14, 2.19, 1.55], [3.14, 2.19, 1.55], 0.09, DARK);
    for (const x of [-0.14, 3.14]) s.beam([x, -0.12, 2], [x, 2.19, 1.55], 0.08, LIGHT);
  }
  return s;
}

const images = new WeakMap<Phaser.GameObjects.Graphics, Phaser.GameObjects.Image>();

/** Adds the chosen open shelter to its existing parcel/corral graphics. */
export function drawStableShelter(g: Phaser.GameObjects.Graphics, progress: number) {
  let image = images.get(g);
  if (progress <= 0) {
    image?.setVisible(false);
    return;
  }
  const stage = Math.max(1, Math.min(6, Math.ceil(progress * 6))),
    key = `stable-shelter-wood-${stage}`;
  if (!g.scene.textures.exists(key)) {
    const texture = g.scene.textures.createCanvas(key, WIDTH * RESOLUTION, HEIGHT * RESOLUTION)!;
    shelter(stage).bake(texture.context, {
      width: WIDTH,
      height: HEIGHT,
      resolution: RESOLUTION,
      originX: WIDTH / 2 - 20,
      originY: 192 - 70,
    });
    texture.refresh();
  }
  if (!image) {
    image = g.scene.add.image(g.x, g.y, key).setOrigin(0.5, 0.75);
    images.set(g, image);
    g.once(Phaser.GameObjects.Events.DESTROY, () => image!.destroy());
  }
  image
    .setTexture(key)
    .setPosition(g.x, g.y)
    .setScale(g.scaleX / RESOLUTION, g.scaleY / RESOLUTION)
    .setDepth(g.depth + 0.1)
    .setVisible(g.visible);
}
