import Phaser from 'phaser';
import { houseDesignMesh } from './house-designs';

const width = 176;
const height = 184;
const resolution = 2;
const originY = 100;
const groundCenter = 40;
const steps = 16;
const model = houseDesignMesh('A', false);
const images = new WeakMap<Phaser.GameObjects.Graphics, Phaser.GameObjects.Image>();
const heights = new Map<number, number>();

function constructionStage(progress: number) {
  return progress >= 1 ? steps : Math.min(steps - 1, Math.max(1, Math.ceil(progress * steps)));
}

function meshAt(stage: number) {
  return stage === steps ? model : model.below(0.16 + (stage / steps) * 2.06);
}

export function houseArtHeight(progress: number) {
  if (progress <= 0) return 44;
  const stage = constructionStage(progress);
  let top = heights.get(stage);
  if (top === undefined) {
    top = 44;
    for (const face of meshAt(stage).faces)
      for (const [x, y, z] of face.points)
        top = Math.max(top, groundCenter - (x + y) * 20 + z * 48);
    heights.set(stage, top);
  }
  return top;
}

export function drawHouse(graphics: Phaser.GameObjects.Graphics, progress: number) {
  let image = images.get(graphics);
  if (progress <= 0) {
    image?.setVisible(false);
    return;
  }
  const stage = constructionStage(progress);
  const key = `house-thatch-${stage}`;
  const { scene } = graphics;
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, width * resolution, height * resolution)!;
    meshAt(stage).bake(texture.context, { width, height, resolution, originX: width / 2, originY });
    texture.refresh();
  }
  if (!image) {
    image = scene.add
      .image(graphics.x, graphics.y, key)
      .setOrigin(0.5, (originY + groundCenter) / height)
      .setScale(1 / resolution);
    images.set(graphics, image);
    graphics.once(Phaser.GameObjects.Events.DESTROY, () => image!.destroy());
  }
  image
    .setTexture(key)
    .setPosition(graphics.x, graphics.y)
    .setDepth(graphics.depth + 0.1)
    .setVisible(graphics.visible);
}
