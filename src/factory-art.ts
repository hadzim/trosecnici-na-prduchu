import Phaser from 'phaser';
import { factoryDesignMesh, type DesignKind } from './factory-designs';
import { BuildingMesh, type V } from './isometric-building-art';
const WIDTH = 320,
  HEIGHT = 320,
  RESOLUTION = 2,
  STEPS = 24;
const images = new WeakMap<Phaser.GameObjects.Graphics, Phaser.GameObjects.Image>();
const heights = new Map<string, number>();
export function factoryArtHeight(kind: string, progress: number) {
  if (progress <= 0) return 64;
  const stage = Math.max(1, Math.min(STEPS, Math.ceil(progress * STEPS))),
    key = `${kind}-${stage}`;
  if (!heights.has(key))
    heights.set(
      key,
      Math.max(
        64,
        ...factoryConstructionMesh(kind as DesignKind, stage / STEPS).faces.flatMap((f) =>
          f.points.map(([x, y, z]) => 60 - (x + y) * 20 + z * 48),
        ),
      ),
    );
  return heights.get(key)!;
}
/** The selected models rise progressively from their foundations. */
export function factoryConstructionMesh(kind: DesignKind, progress: number) {
  const full = factoryDesignMesh(kind, 'C');
  if (progress >= 1) return full;
  const mesh = new BuildingMesh(),
    height = 0.16 + Math.max(0, progress) * 3.6;
  for (const face of full.faces) {
    const points: V[] = [];
    for (let i = 0; i < face.points.length; i++) {
      const a = face.points[i],
        b = face.points[(i + 1) % face.points.length];
      if (a[2] <= height) points.push(a);
      if (a[2] <= height !== b[2] <= height) {
        const t = (height - a[2]) / (b[2] - a[2]);
        points.push(a.map((v, j) => v + (b[j] - v) * t) as V);
      }
    }
    if (points.length >= 3) mesh.faces.push({ points, color: face.color });
  }
  return mesh;
}
export function drawFactory(g: Phaser.GameObjects.Graphics, kind: string, progress: number) {
  let image = images.get(g);
  if (progress <= 0) {
    image?.setVisible(false);
    return;
  }
  const stage = Math.max(1, Math.min(STEPS, Math.ceil(progress * STEPS))),
    key = `factory-c-open-window-${kind}-${stage}`;
  if (!g.scene.textures.exists(key)) {
    const texture = g.scene.textures.createCanvas(key, WIDTH * RESOLUTION, HEIGHT * RESOLUTION)!;
    factoryConstructionMesh(kind as DesignKind, stage / STEPS).bake(texture.context, {
      width: WIDTH,
      height: HEIGHT,
      resolution: RESOLUTION,
      originX: WIDTH / 2,
      originY: HEIGHT * 0.75 - 60,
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
    .setScale(g.scaleX / (3 * RESOLUTION), g.scaleY / (3 * RESOLUTION))
    .setDepth(g.depth + 0.1)
    .setVisible(g.visible);
}
